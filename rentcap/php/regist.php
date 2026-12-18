<?php
require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond_json(405, ['ok' => false, 'error' => 'Metode tidak diizinkan. Gunakan POST.']);
}

$data = get_json_input();
$name = trim((string)($data['name'] ?? ''));
$email = strtolower(trim((string)($data['email'] ?? '')));
$phone = trim((string)($data['phone'] ?? ''));
$password = (string)($data['password'] ?? '');

if ($name === '' || $email === '' || $phone === '' || strlen($password) < 6) {
    respond_json(400, ['ok' => false, 'error' => 'Lengkapi nama, email, nomor HP, dan password minimal 6 karakter.']);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond_json(400, ['ok' => false, 'error' => 'Format email tidak valid.']);
}

try {
    $role = 'pelanggan';
    $hash = password_hash($password, PASSWORD_DEFAULT);

    $stmt = $conn->prepare("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)");
    $stmt->bind_param('sssss', $name, $email, $phone, $hash, $role);
    $stmt->execute();
    $newId = (int)$stmt->insert_id;
    $stmt->close();

    session_regenerate_id(true);
    $_SESSION['user'] = [
        'id' => $newId,
        'name' => $name,
        'email' => $email,
        'phone' => $phone,
        'role' => $role,
    ];

    respond_json(201, [
        'ok' => true,
        'user' => $_SESSION['user'],
        'message' => 'Pendaftaran pelanggan berhasil!'
    ]);
} catch (mysqli_sql_exception $e) {
    if ($conn->errno === 1062) {
        respond_json(409, ['ok' => false, 'error' => 'Email sudah terdaftar. Silakan login atau gunakan email lain.']);
    }
    respond_json(500, ['ok' => false, 'error' => 'Kesalahan database: ' . $e->getMessage()]);
}
