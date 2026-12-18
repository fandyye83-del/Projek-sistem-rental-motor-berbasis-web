<?php
require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond_json(405, ['ok' => false, 'error' => 'Metode tidak diizinkan. Gunakan POST.']);
}

require_owner();
$data = get_json_input();
$action = $data['action'] ?? ($_GET['action'] ?? 'save');

try {
    if ($action === 'delete') {
        $id = (int)($data['id'] ?? 0);
        if ($id <= 0) {
            respond_json(400, ['ok' => false, 'error' => 'ID motor tidak valid.']);
        }
        $stmt = $conn->prepare("DELETE FROM motors WHERE id = ?");
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $stmt->close();

        respond_json(200, ['ok' => true, 'message' => 'Unit motor berhasil dihapus.']);
    }

    // Simpan (Tambah baru atau Edit)
    $id = isset($data['id']) && $data['id'] !== '' ? (int)$data['id'] : 0;
    $name = trim((string)($data['name'] ?? ''));
    $category = trim((string)($data['category'] ?? 'Matic'));
    $plateNumber = strtoupper(trim((string)($data['plate_number'] ?? '')));
    $pricePerDay = (int)($data['price_per_day'] ?? 0);
    $status = trim((string)($data['status'] ?? 'Tersedia'));
    $description = trim((string)($data['description'] ?? ''));
    $imageUrl = trim((string)($data['image_url'] ?? ''));

    $validCategories = ['Matic', 'Sport', 'Bebek/Manual'];
    $validStatuses = ['Tersedia', 'Disewa', 'Perawatan'];

    if ($name === '' || $plateNumber === '' || $pricePerDay <= 0) {
        respond_json(400, ['ok' => false, 'error' => 'Nama motor, plat nomor, dan harga sewa wajib diisi.']);
    }
    if (!in_array($category, $validCategories, true)) {
        $category = 'Matic';
    }
    if (!in_array($status, $validStatuses, true)) {
        $status = 'Tersedia';
    }
    if ($imageUrl === '') {
        $imageUrl = '';
    }

    if ($id > 0) {
        $stmt = $conn->prepare("UPDATE motors SET name = ?, category = ?, plate_number = ?, price_per_day = ?, status = ?, description = ?, image_url = ? WHERE id = ?");
        $stmt->bind_param('sssisssi', $name, $category, $plateNumber, $pricePerDay, $status, $description, $imageUrl, $id);
        $stmt->execute();
        $stmt->close();
        respond_json(200, ['ok' => true, 'id' => $id, 'message' => 'Data motor berhasil diperbarui.']);
    } else {
        $stmt = $conn->prepare("INSERT INTO motors (name, category, plate_number, price_per_day, status, description, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->bind_param('sssisss', $name, $category, $plateNumber, $pricePerDay, $status, $description, $imageUrl);
        $stmt->execute();
        $newId = (int)$stmt->insert_id;
        $stmt->close();
        respond_json(201, ['ok' => true, 'id' => $newId, 'message' => 'Unit motor baru berhasil ditambahkan.']);
    }
} catch (mysqli_sql_exception $e) {
    if ($conn->errno === 1062) {
        respond_json(409, ['ok' => false, 'error' => 'Plat nomor tersebut sudah terdaftar pada unit lain.']);
    }
    respond_json(500, ['ok' => false, 'error' => 'Kesalahan database: ' . $e->getMessage()]);
}
