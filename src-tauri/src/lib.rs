// Aplikasi standalone Simulasi CAT SKD: membungkus static site Next.js (../out)
// dan menyediakan SQLite lokal lewat tauri-plugin-sql (file catskd.db di folder
// data aplikasi). Seluruh logika ujian berjalan di frontend (src/lib/local).
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_sql::Builder::default().build())
    .plugin(tauri_plugin_opener::init())
    .setup(|app| {
      // Pembaruan otomatis hanya di desktop; Android memakai pemberitahuan + tautan APK.
      #[cfg(desktop)]
      {
        app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
        app.handle().plugin(tauri_plugin_process::init())?;
      }
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
