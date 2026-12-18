<?php
require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond_json(405, ['ok' => false, 'error' => 'Metode tidak diizinkan. Gunakan POST.']);
}

$data = get_json_input();
$action = $data['action'] ?? ($_GET['action'] ?? 'create');

try {
    // 1. Buat Pesanan Sewa (Pelanggan / Owner yang login)
    if ($action === 'create') {
        $user = require_login();
        $motorId = (int)($data['motor_id'] ?? 0);
        $customerName = trim((string)($data['customer_name'] ?? ''));
        $customerPhone = trim((string)($data['customer_phone'] ?? ''));
        $startDate = trim((string)($data['start_date'] ?? ''));
        $days = (int)($data['days'] ?? 0);

        if ($motorId <= 0 || $customerName === '' || $customerPhone === '' || $startDate === '' || $days < 1) {
            respond_json(400, ['ok' => false, 'error' => 'Mohon lengkapi semua data pemesanan sewa.']);
        }

        $conn->begin_transaction();

        $stmt = $conn->prepare("SELECT id, name, price_per_day, status FROM motors WHERE id = ? FOR UPDATE");
        $stmt->bind_param('i', $motorId);
        $stmt->execute();
        $motor = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if (!$motor) {
            $conn->rollback();
            respond_json(404, ['ok' => false, 'error' => 'Unit motor tidak ditemukan.']);
        }

        if ($motor['status'] !== 'Tersedia') {
            $conn->rollback();
            respond_json(409, ['ok' => false, 'error' => 'Maaf, motor ini sedang tidak tersedia.']);
        }

        $userId = (int)$user['id'];
        $totalPrice = (int)$motor['price_per_day'] * $days;
        $rentalStatus = 'Menunggu Konfirmasi';

        $ins = $conn->prepare("INSERT INTO rentals (user_id, motor_id, customer_name, customer_phone, start_date, days, total_price, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
        $ins->bind_param('iisssiis', $userId, $motorId, $customerName, $customerPhone, $startDate, $days, $totalPrice, $rentalStatus);
        $ins->execute();
        $newId = (int)$ins->insert_id;
        $ins->close();

        $upd = $conn->prepare("UPDATE motors SET status = 'Disewa' WHERE id = ?");
        $upd->bind_param('i', $motorId);
        $upd->execute();
        $upd->close();

        $conn->commit();

        respond_json(201, [
            'ok' => true,
            'id' => $newId,
            'total_price' => $totalPrice,
            'message' => 'Pesanan sewa motor berhasil dikirim!'
        ]);
    }

    // 2. Update Status Transaksi (Khusus Owner)
    if ($action === 'update_status') {
        require_owner();
        $rentalId = (int)($data['id'] ?? 0);
        $newStatus = trim((string)($data['status'] ?? ''));

        $allowed = ['Menunggu Konfirmasi', 'Aktif', 'Selesai', 'Dibatalkan'];
        if ($rentalId <= 0 || !in_array($newStatus, $allowed, true)) {
            respond_json(400, ['ok' => false, 'error' => 'Status transaksi tidak valid.']);
        }

        $conn->begin_transaction();

        $stmt = $conn->prepare("SELECT id, motor_id FROM rentals WHERE id = ? FOR UPDATE");
        $stmt->bind_param('i', $rentalId);
        $stmt->execute();
        $rental = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if (!$rental) {
            $conn->rollback();
            respond_json(404, ['ok' => false, 'error' => 'Transaksi tidak ditemukan.']);
        }

        $updRental = $conn->prepare("UPDATE rentals SET status = ? WHERE id = ?");
        $updRental->bind_param('si', $newStatus, $rentalId);
        $updRental->execute();
        $updRental->close();

        $motorId = (int)$rental['motor_id'];
        $motorStatus = ($newStatus === 'Selesai' || $newStatus === 'Dibatalkan') ? 'Tersedia' : 'Disewa';
        $updMotor = $conn->prepare("UPDATE motors SET status = ? WHERE id = ?");
        $updMotor->bind_param('si', $motorStatus, $motorId);
        $updMotor->execute();
        $updMotor->close();

        $conn->commit();

        respond_json(200, ['ok' => true, 'message' => 'Status transaksi diperbarui menjadi ' . $newStatus . '.']);
    }

    respond_json(400, ['ok' => false, 'error' => 'Aksi transaksi tidak dikenali.']);
} catch (mysqli_sql_exception $e) {
    $conn->rollback();
    respond_json(500, ['ok' => false, 'error' => 'Kesalahan database: ' . $e->getMessage()]);
}
