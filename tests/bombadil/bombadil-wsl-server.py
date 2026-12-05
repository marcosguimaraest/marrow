import os
from pathlib import Path
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import urlopen


TEMPLATE = sys.stdin.read()
FAKE_BOMBADIL = '''#!/usr/bin/env python3
import os
import pathlib
import signal
import subprocess
import sys
import time
from urllib.request import urlopen

state = pathlib.Path(sys.argv[1])
with urlopen(f'http://127.0.0.1:{sys.argv[2]}/') as response:
    state.with_suffix('.body').write_bytes(response.read())
state.with_suffix('.tmp').write_text(os.getenv('TMPDIR', ''))

def on_interrupt(*_):
    state.with_suffix('.interrupted').touch()
    sys.exit(0)

signal.signal(signal.SIGINT, on_interrupt)
chrome = subprocess.Popen(
    ['chrome-headless-shell', '60'], executable='/bin/sleep', start_new_session=True,
)
state.with_suffix('.pid').write_text(str(chrome.pid))
while not state.with_suffix('.exit').exists():
    time.sleep(0.01)
sys.exit(7)
'''


class OccupiedPortHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'unrelated')

    def log_message(self, *_):
        pass


class WslServerTest(unittest.TestCase):
    def setUp(self):
        lab = TemporaryDirectory(prefix='marrow-bombadil-test-')
        self.addCleanup(lab.cleanup)
        self.root = Path(lab.name)
        fake = self.root / 'fake-bombadil'
        fake.write_text(FAKE_BOMBADIL)
        fake.chmod(0o700)
        dist = self.root / 'dist'
        dist.mkdir()
        (dist / 'index.html').write_text('marrow test fixture')
        self.state = self.root / 'run-state'

    def launch(self, port):
        script = self.root / 'run.sh'
        script.write_text(TEMPLATE.replace('/RUN_DIR', str(self.root)).replace('RUN_PORT', str(port)))
        run = subprocess.Popen(
            ['bash', script], stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, start_new_session=True,
        )
        self.addCleanup(self.stop, run)
        return run

    @staticmethod
    def stop(process):
        if process.poll() is None:
            process.kill()
        process.communicate(timeout=2)

    def wait_for_owned_chrome(self):
        pid_file = self.state.with_suffix('.pid')
        deadline = time.monotonic() + 1
        while time.monotonic() < deadline:
            if pid_file.exists() and (value := pid_file.read_text()):
                pid = int(value)
                pid_fd = os.pidfd_open(pid)
                self.addCleanup(os.close, pid_fd)
                self.addCleanup(self.kill_test_child, pid_fd)
                return pid
            time.sleep(0.01)
        self.fail('fake Bombadil never launched its Chrome child')

    @staticmethod
    def kill_test_child(pid_fd):
        try:
            signal.pidfd_send_signal(pid_fd, signal.SIGKILL)
        except ProcessLookupError:
            pass

    def free_port(self):
        with ThreadingHTTPServer(('127.0.0.1', 0), OccupiedPortHandler) as server:
            return server.server_port

    def assert_port_released(self, port):
        with ThreadingHTTPServer(('127.0.0.1', port), OccupiedPortHandler):
            pass

    def test_failure_leaves_concurrent_chrome_and_cleans_detached_owned_child(self):
        port = self.free_port()
        run = self.launch(port)
        owned_pid = self.wait_for_owned_chrome()
        unrelated = subprocess.Popen(
            ['chrome-headless-shell', '60'], executable='/bin/sleep', start_new_session=True,
        )
        self.addCleanup(self.stop, unrelated)
        self.state.with_suffix('.exit').touch()
        output, errors = run.communicate(timeout=4)

        self.assertEqual(run.returncode, 7, (output, errors))
        self.assertEqual(self.state.with_suffix('.body').read_text(), 'marrow test fixture')
        self.assertIsNone(unrelated.poll(), 'runner killed an unrelated Chrome launched during exploration')
        self.assertFalse(Path(f'/proc/{owned_pid}').exists(), 'runner left its own Chrome child behind')
        scratch = Path(self.state.with_suffix('.tmp').read_text())
        self.assertTrue(scratch.name.startswith('marrow-bombadil-'))
        self.assertFalse(scratch.exists(), 'runner left its browser scratch directory behind')
        self.assert_port_released(port)

    def test_deadline_interrupts_bombadil_and_reaps_its_browser(self):
        port = self.free_port()
        run = self.launch(port)
        owned_pid = self.wait_for_owned_chrome()
        output, errors = run.communicate(timeout=4)

        self.assertEqual(run.returncode, 124, (output, errors))
        self.assertTrue(self.state.with_suffix('.interrupted').is_file())
        self.assertFalse(Path(f'/proc/{owned_pid}').exists())
        self.assert_port_released(port)

    def test_termination_reaps_the_browser_and_releases_the_port(self):
        port = self.free_port()
        run = self.launch(port)
        owned_pid = self.wait_for_owned_chrome()
        run.send_signal(signal.SIGTERM)
        output, errors = run.communicate(timeout=4)

        self.assertEqual(run.returncode, 143, (output, errors))
        self.assertFalse(Path(f'/proc/{owned_pid}').exists())
        self.assert_port_released(port)

    def test_occupied_port_aborts_before_launching_the_browser(self):
        with ThreadingHTTPServer(('127.0.0.1', 0), OccupiedPortHandler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                run = self.launch(server.server_port)
                output, errors = run.communicate(timeout=4)
                self.assertFalse(self.state.with_suffix('.body').exists(), 'runner used the unrelated HTTP server')
                self.assertEqual(run.returncode, 3, (output, errors))
                self.assertIn(str(server.server_port), errors)
                with urlopen(f'http://127.0.0.1:{server.server_port}/', timeout=2) as response:
                    self.assertEqual(response.read(), b'unrelated')
            finally:
                server.shutdown()
                thread.join()


if __name__ == '__main__':
    unittest.main(verbosity=2)
