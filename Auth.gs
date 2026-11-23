function login(username, password) {
  try {
    const rawUser = String(username || '').trim();
    const rawPass = String(password || '').trim();

    if (!rawUser || !rawPass) {
      return { ok: false, message: 'Username dan password wajib diisi.' };
    }

    const normalizedUsername = normalizeText(rawUser);

    // 1. Fallback Built-In Admin Anti-Gagal
    if (
      normalizedUsername === normalizeText(APP_CONFIG.DEFAULT_ADMIN_USERNAME) &&
      rawPass === APP_CONFIG.DEFAULT_ADMIN_PASSWORD
    ) {
      return { ok: true, user: { username: APP_CONFIG.DEFAULT_ADMIN_USERNAME, role: 'Admin' } };
    }

    // 2. Cek di Database Users Spreadsheet
    const users = getSheetData('users');
    const hashedPassword = hashPassword(rawPass);

    const user = users.find(row => row.username === normalizedUsername && (row.password_hash === hashedPassword || row.password_hash === rawPass));
    if (!user) {
      return { ok: false, message: 'Invalid credentials' };
    }

    return { ok: true, user: { username: user.username, role: user.role } };
  } catch (error) {
    return { ok: false, message: error.toString() };
  }
}
