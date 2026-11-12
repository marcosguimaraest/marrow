// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

describe('single-window desktop configuration', () => {
  it('creates and grants capabilities to the main window only', () => {
    const config = JSON.parse(read('../src-tauri/tauri.conf.json'));
    const capability = JSON.parse(read('../src-tauri/capabilities/default.json'));

    expect(config.app.windows.map(window => window.label)).toEqual(['main']);
    expect(capability.windows).toEqual(['main']);
  });

  it('keeps tray restoration and single-instance handling on the main window', () => {
    const native = read('../src-tauri/src/lib.rs');

    expect(native).toContain('tauri_plugin_single_instance::init');
    expect(native).toContain('get_webview_window("main")');
    expect(native).toContain('set_focus()');
    expect(native).toContain('app.exit(0)');
    expect(native).not.toMatch(/widget/i);
  });
});
