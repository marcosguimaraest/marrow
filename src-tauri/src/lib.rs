use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

#[tauri::command]
fn show_widget_window(app: tauri::AppHandle, keep_main: Option<bool>) -> Result<(), String> {
    if let Some(widget) = app.get_webview_window("widget") {
        let _ = widget.set_focusable(false);
        let _ = widget.show();
    }
    if keep_main != Some(true) {
        if let Some(main) = app.get_webview_window("main") {
            let _ = main.hide();
        }
    }
    Ok(())
}

#[tauri::command]
fn expand_from_widget_window(app: tauri::AppHandle, keep_widget: Option<bool>) -> Result<(), String> {
    if keep_widget != Some(true) {
        if let Some(widget) = app.get_webview_window("widget") {
            let _ = widget.hide();
        }
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn hide_widget_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(widget) = app.get_webview_window("widget") {
        let _ = widget.hide();
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(widget) = app.get_webview_window("widget") {
                if widget.is_visible().unwrap_or(false) {
                    let _ = widget.show();
                    return;
                }
            }
            if let Some(main) = app.get_webview_window("main") {
                let _ = main.show();
                let _ = main.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            show_widget_window,
            expand_from_widget_window,
            hide_widget_window
        ])
        .setup(|app| {
            let show_main = MenuItem::with_id(app, "show_main", "Abrir Marrow", true, None::<&str>)?;
            let show_widget = MenuItem::with_id(app, "show_widget", "Modo Widget", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_main, &show_widget, &quit])?;

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    match event.id.as_ref() {
                        "show_main" => {
                            if let Some(main) = app.get_webview_window("main") {
                                let _ = main.show();
                                let _ = main.set_focus();
                            }
                            if let Some(widget) = app.get_webview_window("widget") {
                                let _ = widget.hide();
                            }
                        }
                        "show_widget" => {
                            if let Some(widget) = app.get_webview_window("widget") {
                                let _ = widget.show();
                            }
                            if let Some(main) = app.get_webview_window("main") {
                                let _ = main.hide();
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(widget) = app.get_webview_window("widget") {
                            if widget.is_visible().unwrap_or(false) {
                                let _ = widget.show();
                                return;
                            }
                        }
                        if let Some(main) = app.get_webview_window("main") {
                            let _ = main.show();
                            let _ = main.set_focus();
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
