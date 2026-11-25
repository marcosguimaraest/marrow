"""Serve the test bundle and supervise just this run's processes in WSL."""

import ctypes
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from time import monotonic, sleep


class StaticHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def adopt_orphans():
    # Chromium changes process groups. A Linux child subreaper still adopts
    # the run's orphans, even if they have detached into their own sessions.
    pr_set_child_subreaper = 36
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(pr_set_child_subreaper, 1, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), 'could not enable child subreaper')


def reap_run_children():
    pid = os.getpid()
    children = Path(f'/proc/{pid}/task/{pid}/children')
    deadline = monotonic() + 5
    while True:
        try:
            reaped, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return
        if reaped:
            continue

        # Killing a direct child may orphan further descendants. They are
        # adopted here and handled on the next pass, with no global PID scan.
        for child in children.read_text().split():
            try:
                os.kill(int(child), signal.SIGKILL)
            except ProcessLookupError:
                pass
        if monotonic() >= deadline:
            raise OSError('run descendants did not exit within the cleanup deadline')
        sleep(0.01)


def run_command(command, timeout, scratch):
    stop_signal = None

    def request_stop(signum, _frame):
        nonlocal stop_signal
        stop_signal = signum

    signal.signal(signal.SIGINT, request_stop)
    signal.signal(signal.SIGTERM, request_stop)

    try:
        child = subprocess.Popen(
            command, start_new_session=True, env={**os.environ, 'TMPDIR': scratch},
        )
        deadline = monotonic() + timeout
        while stop_signal is None:
            remaining = deadline - monotonic()
            if remaining <= 0:
                break
            try:
                status = child.wait(timeout=min(remaining, 0.1))
                return status if status >= 0 else 128 - status
            except subprocess.TimeoutExpired:
                pass

        if stop_signal is not None:
            return 128 + stop_signal

        # Give Bombadil time to close its trace before forcibly reaping it.
        child.send_signal(signal.SIGINT)
        try:
            child.wait(timeout=10)
        except subprocess.TimeoutExpired:
            pass
        return 124
    finally:
        reap_run_children()


def main(dist, port, timeout, *command):
    if not (Path(dist) / 'index.html').is_file():
        raise OSError(f'build missing from {dist}')

    adopt_orphans()
    handler = partial(StaticHandler, directory=dist)
    try:
        server = ThreadingHTTPServer(('127.0.0.1', int(port)), handler)
    except OSError as error:
        raise OSError(f'could not bind static server to 127.0.0.1:{port}: {error.strerror}') from error

    with server, TemporaryDirectory(prefix='marrow-bombadil-') as scratch:
        thread = Thread(target=server.serve_forever, kwargs={'poll_interval': 0.05})
        thread.start()
        try:
            return run_command(command, int(timeout), scratch)
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    try:
        sys.exit(main(*sys.argv[1:]))
    except OSError as error:
        print(f'Bombadil runner: {error}', file=sys.stderr)
        sys.exit(3)
