<?php
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
    session_start();
}

header('Content-Type: application/json; charset=utf-8');

$host   = '';
$user   = '';
$pass   = '';
$dbname = '';

$conn = new mysqli($host, $user, $pass, $dbname);
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode([
        'ok' => false,
        'error' => 'Koneksi database gagal: ' . $conn->connect_error . '. Pastikan MySQL aktif dan file php/database.sql sudah diimpor.'
    ]);
    exit;
}

$conn->set_charset('utf8mb4');

// Otomatis inisialisasi password_hash valid pada akun demo jika masih berupa placeholder
$resInit = $conn->query("SELECT id, password_hash FROM users WHERE password_hash IN ('AUTO_INIT_OWNER', 'AUTO_INIT_PELANGGAN')");
if ($resInit && $resInit->num_rows > 0) {
    while ($uRow = $resInit->fetch_assoc()) {
        $plain = $uRow['password_hash'] === 'AUTO_INIT_OWNER' ? 'Owner123!' : 'Pelanggan123!';
        $hashed = password_hash($plain, PASSWORD_DEFAULT);
        $uid = (int)$uRow['id'];
        $upd = $conn->prepare("UPDATE users SET password_hash = ? WHERE id = ?");
        $upd->bind_param('si', $hashed, $uid);
        $upd->execute();
        $upd->close();
    }
}

function get_json_input(): array {
    $raw = file_get_contents('php://input');
    if ($raw) {
        $data = json_decode($raw, true);
        if (is_array($data)) return $data;
    }
    return $_POST;
}

function respond_json(int $code, array $payload): void {
    http_response_code($code);
    echo json_encode($payload);
    exit;
}

function current_user(): ?array {
    if (!isset($_SESSION['user']) || !is_array($_SESSION['user'])) {
        return null;
    }
    return $_SESSION['user'];
}

function require_login(): array {
    $u = current_user();
    if (!$u) {
        respond_json(401, ['ok' => false, 'error' => 'Silakan login terlebih dahulu.']);
    }
    return $u;
}

function require_owner(): array {
    $u = require_login();
    if (($u['role'] ?? '') !== 'owner') {
        respond_json(403, ['ok' => false, 'error' => 'Akses ditolak. Fitur ini khusus untuk Owner.']);
    }
    return $u;
}
