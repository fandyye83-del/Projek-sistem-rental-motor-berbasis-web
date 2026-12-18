<?php
require_once __DIR__ . '/config.php';

$user = current_user();

// Ambil daftar seluruh armada motor
$motors = [];
$resMotors = $conn->query("SELECT id, name, category, plate_number, price_per_day, status, description, image_url, created_at FROM motors ORDER BY id ASC");
while ($row = $resMotors->fetch_assoc()) {
    $row['id'] = (int)$row['id'];
    $row['price_per_day'] = (int)$row['price_per_day'];
    $motors[] = $row;
}

// Ambil transaksi sesuai role (owner: semua transaksi; pelanggan: transaksi miliknya sendiri)
$rentals = [];
if ($user && $user['role'] === 'owner') {
    $resRentals = $conn->query("
        SELECT r.id, r.user_id, r.motor_id, m.name AS motor_name, m.plate_number, m.category AS motor_category,
               r.customer_name, r.customer_phone, r.start_date, r.days,
               r.total_price, r.status, r.created_at
        FROM rentals r
        LEFT JOIN motors m ON r.motor_id = m.id
        ORDER BY r.id DESC
    ");
    while ($row = $resRentals->fetch_assoc()) {
        $row['id'] = (int)$row['id'];
        $row['user_id'] = $row['user_id'] !== null ? (int)$row['user_id'] : null;
        $row['motor_id'] = (int)$row['motor_id'];
        $row['days'] = (int)$row['days'];
        $row['total_price'] = (int)$row['total_price'];
        $rentals[] = $row;
    }
} elseif ($user && $user['role'] === 'pelanggan') {
    $uid = (int)$user['id'];
    $stmt = $conn->prepare("
        SELECT r.id, r.user_id, r.motor_id, m.name AS motor_name, m.plate_number, m.category AS motor_category,
               r.customer_name, r.customer_phone, r.start_date, r.days,
               r.total_price, r.status, r.created_at
        FROM rentals r
        LEFT JOIN motors m ON r.motor_id = m.id
        WHERE r.user_id = ?
        ORDER BY r.id DESC
    ");
    $stmt->bind_param('i', $uid);
    $stmt->execute();
    $resRentals = $stmt->get_result();
    while ($row = $resRentals->fetch_assoc()) {
        $row['id'] = (int)$row['id'];
        $row['user_id'] = $row['user_id'] !== null ? (int)$row['user_id'] : null;
        $row['motor_id'] = (int)$row['motor_id'];
        $row['days'] = (int)$row['days'];
        $row['total_price'] = (int)$row['total_price'];
        $rentals[] = $row;
    }
    $stmt->close();
}

$totalPelanggan = 0;
if ($user && $user['role'] === 'owner') {
    $resUsers = $conn->query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'pelanggan'");
    if ($resUsers) {
        $totalPelanggan = (int)$resUsers->fetch_assoc()['cnt'];
    }
}

respond_json(200, [
    'ok' => true,
    'user' => $user,
    'motors' => $motors,
    'rentals' => $rentals,
    'total_pelanggan' => $totalPelanggan
]);
