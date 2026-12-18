<?php
require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond_json(405, ['ok' => false, 'error' => 'Metode tidak diizinkan. Gunakan POST.']);
}

$data = get_json_input();
$email = strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    respond_json(400, ['ok' => false, 'error' => 'Email dan password wajib diisi.']);
}

$stmt = $conn->prepare("SELECT id, name, email, phone, password_hash, role FROM users WHERE LOWER(email) = ? LIMIT 1");
$stmt->bind_param('s', $email);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$user || !password_verify($password, (string)$user['password_hash'])) {
    respond_json(401, ['ok' => false, 'error' => 'Email atau password salah.']);
}

session_regenerate_id(true);
$_SESSION['user'] = [
    'id' => (int)$user['id'],
    'name' => $user['name'],
    'email' => $user['email'],
    'phone' => $user['phone'],
    'role' => $user['role'],
];

respond_json(200, [
    'ok' => true,
    'user' => $_SESSION['user'],
    'message' => 'Login berhasil! Selamat datang, ' . $user['name'] . '.'
]);
