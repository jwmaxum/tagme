import type { Dictionary } from "./catalog";

export const radar: Dictionary = {
  "같은 구역": ["Same area", "同じエリア", "同一区域", "同一區域", "Area yang sama", "Misma zona", "Même zone", "نفس المنطقة"],
  "1촌 {first} · 2촌 {second}": ["1st {first} · 2nd {second}", "1次 {first} · 2次 {second}", "一度 {first} · 二度 {second}", "一度 {first} · 二度 {second}", "Ke-1 {first} · Ke-2 {second}", "1.º {first} · 2.º {second}", "1er {first} · 2e {second}", "أولى {first} · ثانية {second}"],
  "반경 {radius}": ["Radius {radius}", "半径 {radius}", "半径 {radius}", "半徑 {radius}", "Radius {radius}", "Radio de {radius}", "Rayon de {radius}", "نطاق {radius}"],
  "현재 위치 확인 중": ["Locating you…", "現在地を確認中", "正在定位", "正在定位", "Mencari lokasi…", "Localizando…", "Localisation…", "جارٍ تحديد الموقع"],
  "위치 권한과 GPS를 확인하고 다시 시도해 주세요.": ["Check location access and GPS, then try again.", "位置情報の許可とGPSを確認し、やり直してください。", "请检查定位权限和 GPS 后重试。", "請檢查定位權限和 GPS 後再試。", "Periksa izin lokasi dan GPS, lalu coba lagi.", "Comprueba el permiso de ubicación y el GPS e inténtalo de nuevo.", "Vérifiez l’accès à la position et le GPS, puis réessayez.", "تحقق من إذن الموقع ونظام GPS ثم حاول مجددًا."],
  "위치 공유 상태를 확인하지 못했습니다. 연결을 확인해 주세요.": ["Couldn’t check location sharing. Check your connection.", "位置情報の共有状態を確認できません。接続を確認してください。", "无法确认位置共享状态，请检查网络。", "無法確認位置分享狀態，請檢查網路。", "Status berbagi lokasi tidak tersedia. Periksa koneksi Anda.", "No se pudo comprobar el uso compartido de la ubicación. Comprueba tu conexión.", "Impossible de vérifier le partage de position. Vérifiez votre connexion.", "تعذر التحقق من حالة مشاركة الموقع. تحقق من الاتصال."],
  "공유 중지를 확인하지 못했습니다. 다시 시도해 주세요.": ["Couldn’t confirm that sharing stopped. Try again.", "共有の停止を確認できません。もう一度お試しください。", "无法确认是否已停止共享，请重试。", "無法確認是否已停止分享，請再試。", "Tidak dapat memastikan berbagi sudah berhenti. Coba lagi.", "No se pudo confirmar el fin del uso compartido. Inténtalo otra vez.", "Impossible de confirmer l’arrêt du partage. Réessayez.", "تعذر تأكيد إيقاف المشاركة. حاول مجددًا."],
  "위치는 1분에 한 번 갱신할 수 있습니다.": ["You can update your location once a minute.", "位置は1分に1回更新できます。", "每分钟可更新一次位置。", "每分鐘可更新一次位置。", "Lokasi dapat diperbarui sekali per menit.", "Puedes actualizar tu ubicación una vez por minuto.", "Vous pouvez actualiser votre position une fois par minute.", "يمكن تحديث موقعك مرة كل دقيقة."],
  "내 위치 공유 종료까지 약 {minutes}분": ["Sharing ends in about {minutes} min", "共有終了まで約{minutes}分", "约 {minutes} 分钟后停止共享", "約 {minutes} 分鐘後停止分享", "Berbagi berakhir dalam sekitar {minutes} menit", "El uso compartido termina en unos {minutes} min", "Fin du partage dans environ {minutes} min", "تنتهي المشاركة خلال نحو {minutes} دقيقة"],
  "위치 공유 중지": ["Stop sharing location", "位置情報の共有を停止", "停止共享位置", "停止分享位置", "Berhenti berbagi lokasi", "Dejar de compartir ubicación", "Arrêter le partage de position", "إيقاف مشاركة الموقع"],
  "동의하면 지금의 대략적인 위치를 15분간 공유합니다. 1촌과 2촌에게 방향별 인원수만 보입니다.": [
    "If you agree, your current approximate location is shared for 15 minutes. First- and second-degree connections see only counts by direction.",
    "同意すると、現在のおおよその位置を15分間共有します。1次・2次のつながりには方角別の人数のみ表示されます。",
    "同意后，将共享当前的大致位置 15 分钟。一度和二度人脉只能看到各方向的人数。",
    "同意後，將分享目前的大約位置 15 分鐘。一度和二度人脈只能看到各方向的人數。",
    "Jika Anda setuju, perkiraan lokasi Anda sekarang dibagikan selama 15 menit. Koneksi tingkat 1 dan 2 hanya melihat jumlah orang per arah.",
    "Si aceptas, tu ubicación aproximada actual se compartirá durante 15 minutos. Tus contactos de primer y segundo grado solo verán cifras por dirección.",
    "Avec votre accord, votre position approximative actuelle est partagée pendant 15 minutes. Vos relations de 1er et 2e degré ne voient que le nombre de personnes par direction.",
    "بموافقتك ستشارك موقعك التقريبي الحالي لمدة 15 دقيقة. تظهر لجهات الاتصال من الدرجة الأولى والثانية أعداد الأشخاص حسب الاتجاه فقط."
  ],
  "동의하고 15분간 위치 공유": ["Agree and share for 15 min", "同意して15分間共有", "同意共享位置 15 分钟", "同意分享位置 15 分鐘", "Setuju dan bagikan selama 15 menit", "Aceptar y compartir 15 min", "Accepter et partager pendant 15 min", "الموافقة والمشاركة لمدة 15 دقيقة"],
  "내 위치 갱신 및 15분 연장": ["Update location for another 15 min", "位置を更新して15分間共有", "更新位置并再共享 15 分钟", "更新位置並再分享 15 分鐘", "Perbarui lokasi selama 15 menit lagi", "Actualizar ubicación por otros 15 min", "Actualiser la position pour 15 min de plus", "تحديث الموقع والمشاركة لمدة 15 دقيقة أخرى"],
};
