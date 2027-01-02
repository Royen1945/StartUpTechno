<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['SERVER_PORT'] ?? '') === '443');
$cookieLifetime = 60 * 60 * 8;
session_set_cookie_params([
    'lifetime' => $cookieLifetime,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

$environment = strtolower((string) (getenv('PHC_ENV') ?: 'local'));
$config = [];
$configFile = __DIR__ . '/config.php';
if (is_file($configFile)) {
    $config = require $configFile;
}
$dbHost = getenv('PHC_DB_HOST') ?: ($config['host'] ?? '127.0.0.1');
$dbName = getenv('PHC_DB_NAME') ?: ($config['name'] ?? 'phc');
$dbUser = getenv('PHC_DB_USER') ?: ($config['user'] ?? 'root');
$dbPass = getenv('PHC_DB_PASS') ?: ($config['pass'] ?? '');

if ($environment === 'production' && (
    getenv('PHC_DB_HOST') === false
    || getenv('PHC_DB_NAME') === false
    || getenv('PHC_DB_USER') === false
    || getenv('PHC_DB_PASS') === false
    || getenv('PHC_DB_USER') === 'root'
)) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Konfigurasi database produksi belum lengkap.',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$uploadRoot = getenv('PHC_UPLOAD_DIR') ?: (
    dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'phc-private' . DIRECTORY_SEPARATOR . 'uploads'
);

try {
    $pdo = new PDO(
        "mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4",
        $dbUser,
        $dbPass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (Throwable $error) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database tidak dapat dihubungkan.']);
    exit;
}

function respond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function inputData(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (str_contains($contentType, 'application/json')) {
        $decoded = json_decode(file_get_contents('php://input'), true);
        return is_array($decoded) ? $decoded : [];
    }
    return $_POST;
}

function requireAuth(): array
{
    if (empty($_SESSION['user_id']) || empty($_SESSION['family_group_id'])) {
        respond(['success' => false, 'message' => 'Silakan masuk terlebih dahulu.'], 401);
    }
    return [
        'user_id' => (int) $_SESSION['user_id'],
        'family_group_id' => (int) $_SESSION['family_group_id'],
    ];
}

function requiredString(array $data, string $key, int $maxLength): string
{
    $value = trim((string) ($data[$key] ?? ''));
    if ($value === '' || mb_strlen($value) > $maxLength) {
        respond(['success' => false, 'message' => "Data {$key} tidak valid."], 422);
    }
    return $value;
}

function optionalString(array $data, string $key, int $maxLength): ?string
{
    $value = trim((string) ($data[$key] ?? ''));
    if ($value === '') {
        return null;
    }
    if (mb_strlen($value) > $maxLength) {
        respond(['success' => false, 'message' => "Data {$key} terlalu panjang."], 422);
    }
    return $value;
}

function memberIdForFamily(array $data, int $familyId, bool $required = false): ?int
{
    $rawId = (int) ($data['memberId'] ?? 0);
    if ($rawId === 0) {
        if ($required) {
            respond(['success' => false, 'message' => 'Anggota keluarga tidak valid.'], 422);
        }
        return null;
    }
    global $pdo;
    $stmt = $pdo->prepare('SELECT id FROM family_members WHERE id = ? AND family_group_id = ?');
    $stmt->execute([$rawId, $familyId]);
    if (!$stmt->fetch()) {
        respond(['success' => false, 'message' => 'Anggota keluarga tidak valid.'], 422);
    }
    return $rawId;
}

function uploadAbsolutePath(string $relativePath): string
{
    global $uploadRoot;
    $normalized = str_replace('\\', '/', $relativePath);
    if (!str_starts_with($normalized, 'medical/') || str_contains($normalized, '..')) {
        throw new RuntimeException('Path upload tidak valid.');
    }
    return rtrim($uploadRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR
        . str_replace('/', DIRECTORY_SEPARATOR, $normalized);
}

function ensureUploadDirectory(): void
{
    global $uploadRoot;
    $directory = rtrim($uploadRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'medical';
    if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) {
        throw new RuntimeException('Direktori upload tidak dapat dibuat.');
    }
}

$action = $_GET['action'] ?? '';
$data = inputData();

try {
    if ($action === 'register') {
        $name = requiredString($data, 'name', 80);
        $familyName = requiredString($data, 'family', 80);
        $email = strtolower(requiredString($data, 'email', 254));
        $password = (string) ($data['password'] ?? '');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            respond(['success' => false, 'message' => 'Format email tidak valid.'], 422);
        }
        if (strlen($password) < 8 || strlen($password) > 128) {
            respond(['success' => false, 'message' => 'Kata sandi minimal 8 karakter.'], 422);
        }

        $pdo->beginTransaction();
        $exists = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $exists->execute([$email]);
        if ($exists->fetch()) {
            $pdo->rollBack();
            respond(['success' => false, 'message' => 'Email sudah terdaftar.'], 409);
        }

        $insertUser = $pdo->prepare(
            'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)'
        );
        $insertUser->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
        $userId = (int) $pdo->lastInsertId();

        $insertFamily = $pdo->prepare(
            'INSERT INTO family_groups (owner_id, name) VALUES (?, ?)'
        );
        $insertFamily->execute([$userId, $familyName]);
        $familyId = (int) $pdo->lastInsertId();
        $pdo->commit();

        try {
            $insertPlan = $pdo->prepare(
                'INSERT INTO family_subscriptions (family_group_id, plan_id, status, started_at, ends_at)
                 SELECT ?, id, "active", CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 MONTH)
                 FROM subscription_plans WHERE is_active = 1 ORDER BY id LIMIT 1'
            );
            $insertPlan->execute([$familyId]);
        } catch (Throwable $subscriptionError) {
            // Registration remains valid when the optional subscription table is unavailable.
        }

        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;
        $_SESSION['family_group_id'] = $familyId;
        respond(['success' => true, 'message' => 'Akun keluarga berhasil dibuat.']);
    }

    if ($action === 'login') {
        $email = strtolower(requiredString($data, 'email', 254));
        $password = (string) ($data['password'] ?? '');
        $stmt = $pdo->prepare(
            'SELECT u.id, u.password_hash, f.id AS family_group_id
             FROM users u
             JOIN family_groups f ON f.owner_id = u.id
             WHERE u.email = ?'
        );
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) {
            respond(['success' => false, 'message' => 'Email atau kata sandi salah.'], 401);
        }
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $user['id'];
        $_SESSION['family_group_id'] = (int) $user['family_group_id'];
        respond(['success' => true, 'message' => 'Berhasil masuk.']);
    }

    if ($action === 'logout') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        respond(['success' => true]);
    }

    $auth = requireAuth();
    $familyId = $auth['family_group_id'];

    if ($action === 'bootstrap') {
        $profiles = $pdo->prepare('SELECT id, name, relationship, birth_date AS birthdate, blood_type AS bloodType, allergies FROM family_members WHERE family_group_id = ? ORDER BY name');
        $profiles->execute([$familyId]);

        $medications = $pdo->prepare('SELECT id, family_member_id AS memberId, name, dose, reminder_time AS time, notes AS note, is_active FROM medication_schedules WHERE family_group_id = ? ORDER BY reminder_time');
        $medications->execute([$familyId]);

        $documents = $pdo->prepare('SELECT id, family_member_id AS memberId, document_type AS documentType, file_name AS fileName, file_path AS filePath, mime_type AS mimeType, file_size AS fileSize, notes AS note, created_at AS createdAt FROM medical_documents WHERE family_group_id = ? ORDER BY created_at DESC');
        $documents->execute([$familyId]);
        $documentRows = array_map(
            static fn (array $document): array => [
                ...$document,
                'filePath' => 'api.php?action=download_document&id=' . (int) $document['id'],
            ],
            $documents->fetchAll()
        );

        $immunizations = $pdo->prepare('SELECT i.id, i.family_member_id AS memberId, i.vaccine_code AS vaccineCode, i.vaccine_name AS vaccineName, i.scheduled_date AS date, i.completed_at AS completedAt, i.notes AS note FROM immunizations i JOIN family_members m ON m.id = i.family_member_id WHERE m.family_group_id = ? ORDER BY i.scheduled_date');
        $immunizations->execute([$familyId]);

        respond([
            'success' => true,
            'data' => [
                'profiles' => $profiles->fetchAll(),
                'medications' => $medications->fetchAll(),
                'medicalDocuments' => $documentRows,
                'immunizations' => $immunizations->fetchAll(),
            ],
        ]);
    }

    if ($action === 'download_document') {
        $id = (int) ($_GET['id'] ?? 0);
        $stmt = $pdo->prepare('SELECT file_path, file_name, mime_type FROM medical_documents WHERE id = ? AND family_group_id = ?');
        $stmt->execute([$id, $familyId]);
        $document = $stmt->fetch();
        if (!$document) {
            respond(['success' => false, 'message' => 'Dokumen tidak ditemukan.'], 404);
        }
        $absolutePath = uploadAbsolutePath($document['file_path']);
        if (!is_file($absolutePath)) {
            respond(['success' => false, 'message' => 'File dokumen tidak tersedia.'], 404);
        }
        $downloadName = preg_replace('/[^A-Za-z0-9._ -]/', '_', (string) $document['file_name']) ?: 'dokumen';
        header('Content-Type: ' . $document['mime_type']);
        header('Content-Disposition: inline; filename="' . $downloadName . '"');
        header('X-Content-Type-Options: nosniff');
        readfile($absolutePath);
        exit;
    }

    if ($action === 'create_profile') {
        $relationship = requiredString($data, 'relationship', 20);
        $allowedRelationships = ['Ibu', 'Ayah', 'Pasangan', 'Anak', 'Saudara', 'Kerabat'];
        if (!in_array($relationship, $allowedRelationships, true)) {
            respond(['success' => false, 'message' => 'Hubungan keluarga tidak valid.'], 422);
        }
        $stmt = $pdo->prepare('INSERT INTO family_members (family_group_id, name, relationship, birth_date, blood_type, allergies) VALUES (?, ?, ?, NULLIF(?, ""), NULLIF(?, ""), ?)');
        $stmt->execute([
            $familyId,
            requiredString($data, 'name', 80),
            $relationship,
            (string) ($data['birthdate'] ?? ''),
            (string) ($data['bloodType'] ?? ''),
            optionalString($data, 'allergies', 240),
        ]);
        respond(['success' => true, 'id' => (int) $pdo->lastInsertId()]);
    }

    if ($action === 'delete_profile') {
        $id = (int) ($data['id'] ?? 0);
        $documents = $pdo->prepare('SELECT file_path FROM medical_documents WHERE family_member_id = ? AND family_group_id = ?');
        $documents->execute([$id, $familyId]);
        $documentPaths = $documents->fetchAll();
        $stmt = $pdo->prepare('DELETE FROM family_members WHERE id = ? AND family_group_id = ?');
        $stmt->execute([$id, $familyId]);
        foreach ($documentPaths as $document) {
            $absolutePath = uploadAbsolutePath($document['file_path']);
            if (is_file($absolutePath)) {
                unlink($absolutePath);
            }
        }
        respond(['success' => true]);
    }

    if ($action === 'create_medication') {
        $memberId = memberIdForFamily($data, $familyId);
        $stmt = $pdo->prepare('INSERT INTO medication_schedules (family_group_id, family_member_id, name, dose, reminder_time, notes) VALUES (?, NULLIF(?, ""), ?, ?, ?, ?)');
        $stmt->execute([
            $familyId,
            $memberId ? (string) $memberId : '',
            requiredString($data, 'name', 80),
            requiredString($data, 'dose', 80),
            requiredString($data, 'time', 8),
            optionalString($data, 'note', 240),
        ]);
        respond(['success' => true, 'id' => (int) $pdo->lastInsertId()]);
    }

    if ($action === 'delete_document') {
        $id = (int) ($data['id'] ?? 0);
        $stmt = $pdo->prepare('SELECT file_path FROM medical_documents WHERE id = ? AND family_group_id = ?');
        $stmt->execute([$id, $familyId]);
        $document = $stmt->fetch();
        if ($document) {
            $absolutePath = uploadAbsolutePath($document['file_path']);
            if (is_file($absolutePath)) {
                unlink($absolutePath);
            }
            $delete = $pdo->prepare('DELETE FROM medical_documents WHERE id = ? AND family_group_id = ?');
            $delete->execute([$id, $familyId]);
        }
        respond(['success' => true]);
    }

    if ($action === 'delete_medication') {
        $id = (int) ($data['id'] ?? 0);
        $stmt = $pdo->prepare('DELETE FROM medication_schedules WHERE id = ? AND family_group_id = ?');
        $stmt->execute([$id, $familyId]);
        respond(['success' => true]);
    }

    if ($action === 'create_document') {
        $upload = $_FILES['file'] ?? null;
        if (!$upload || $upload['error'] !== UPLOAD_ERR_OK) {
            respond(['success' => false, 'message' => 'Unggah foto dokumen gagal.'], 422);
        }
        $allowedTypes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $fileType = mime_content_type($upload['tmp_name']);
        if (!isset($allowedTypes[$fileType]) || $upload['size'] > 5 * 1024 * 1024) {
            respond(['success' => false, 'message' => 'File harus JPG, PNG, atau WEBP maksimal 5 MB.'], 422);
        }
        $documentType = requiredString($data, 'documentType', 40);
        $allowedDocumentTypes = ['Resep obat', 'Hasil pemeriksaan', 'Dokumen medis lainnya'];
        if (!in_array($documentType, $allowedDocumentTypes, true)) {
            respond(['success' => false, 'message' => 'Jenis dokumen tidak valid.'], 422);
        }
        $memberId = memberIdForFamily($data, $familyId);
        $note = optionalString($data, 'note', 240);
        ensureUploadDirectory();
        $storedName = bin2hex(random_bytes(16)) . '.' . $allowedTypes[$fileType];
        $relativePath = 'medical/' . $storedName;
        $absolutePath = uploadAbsolutePath($relativePath);
        if (!move_uploaded_file($upload['tmp_name'], $absolutePath)) {
            respond(['success' => false, 'message' => 'File tidak dapat disimpan.'], 500);
        }
        try {
            $stmt = $pdo->prepare('INSERT INTO medical_documents (family_group_id, family_member_id, document_type, file_name, file_path, mime_type, file_size, notes) VALUES (?, NULLIF(?, ""), ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                $familyId,
                $memberId ? (string) $memberId : '',
                $documentType,
                basename($upload['name']),
                $relativePath,
                $fileType,
                (int) $upload['size'],
                $note,
            ]);
            $documentId = (int) $pdo->lastInsertId();
        } catch (Throwable $error) {
            if (is_file($absolutePath)) {
                unlink($absolutePath);
            }
            throw $error;
        }
        respond([
            'success' => true,
            'id' => $documentId,
            'filePath' => 'api.php?action=download_document&id=' . $documentId,
        ]);
    }

    if ($action === 'create_immunization') {
        $memberId = memberIdForFamily($data, $familyId, true);
        $stmt = $pdo->prepare('INSERT INTO immunizations (family_member_id, vaccine_code, vaccine_name, scheduled_date, notes) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([
            $memberId,
            requiredString($data, 'vaccineCode', 30),
            requiredString($data, 'vaccineName', 100),
            requiredString($data, 'date', 10),
            optionalString($data, 'note', 240),
        ]);
        respond(['success' => true, 'id' => (int) $pdo->lastInsertId()]);
    }

    if ($action === 'create_consultation') {
        $memberId = memberIdForFamily($data, $familyId);
        $stmt = $pdo->prepare('INSERT INTO consultation_requests (family_group_id, family_member_id, requester_name, specialty, complaint, method) VALUES (?, NULLIF(?, ""), ?, ?, ?, ?)');
        $stmt->execute([
            $familyId,
            $memberId ? (string) $memberId : '',
            requiredString($data, 'name', 80),
            requiredString($data, 'specialist', 20),
            requiredString($data, 'complaint', 500),
            requiredString($data, 'method', 20),
        ]);
        respond(['success' => true, 'id' => (int) $pdo->lastInsertId()]);
    }

    if ($action === 'create_emergency_qr') {
        $qrToken = (string) ($data['qrToken'] ?? '');
        if (!preg_match('/^[a-f0-9]{64}$/i', $qrToken)) {
            respond(['success' => false, 'message' => 'Token QR tidak valid.'], 422);
        }
        $memberId = memberIdForFamily($data, $familyId);
        $stmt = $pdo->prepare('INSERT INTO emergency_qr_profiles (family_group_id, family_member_id, full_name, blood_type, emergency_contact, allergies, consent_acknowledged, qr_token) VALUES (?, NULLIF(?, ""), ?, NULLIF(?, ""), ?, ?, 1, ?)');
        $stmt->execute([
            $familyId,
            $memberId ? (string) $memberId : '',
            requiredString($data, 'name', 80),
            (string) ($data['bloodType'] ?? ''),
            optionalString($data, 'contact', 30),
            optionalString($data, 'allergies', 240),
            $qrToken,
        ]);
        respond(['success' => true, 'id' => (int) $pdo->lastInsertId(), 'qrToken' => $qrToken]);
    }

    if ($action === 'create_payment') {
        $method = requiredString($data, 'method', 20);
        $allowedMethods = ['BCA', 'Mandiri', 'BNI', 'BRI', 'QRIS'];
        if (!in_array($method, $allowedMethods, true)) {
            respond(['success' => false, 'message' => 'Metode pembayaran tidak valid.'], 422);
        }

        $planStmt = $pdo->prepare('SELECT id, price_monthly FROM subscription_plans WHERE is_active = 1 ORDER BY id LIMIT 1');
        $planStmt->execute();
        $plan = $planStmt->fetch();
        if (!$plan) {
            respond(['success' => false, 'message' => 'Paket langganan tidak tersedia.'], 409);
        }

        $reference = 'PHC-' . strtoupper(bin2hex(random_bytes(5)));
        $instructions = match ($method) {
            'BCA' => 'Lakukan transfer ke rekening merchant BCA yang tertera di halaman verifikasi setelah akun merchant dikonfigurasi.',
            'Mandiri' => 'Lakukan transfer ke rekening merchant Mandiri yang tertera di halaman verifikasi setelah akun merchant dikonfigurasi.',
            'BNI' => 'Lakukan transfer ke rekening merchant BNI yang tertera di halaman verifikasi setelah akun merchant dikonfigurasi.',
            'BRI' => 'Lakukan transfer ke rekening merchant BRI yang tertera di halaman verifikasi setelah akun merchant dikonfigurasi.',
            'QRIS' => 'Gunakan aplikasi bank atau e-wallet untuk memindai QRIS merchant yang ditampilkan pada halaman verifikasi setelah merchant dikonfigurasi.',
        };
        $qrisPayload = null;
        if ($method === 'QRIS') {
            $qrisPayload = 'PHC-TEST-QRIS|' . $reference . '|IDR|' . $plan['price_monthly'];
        }

        $stmt = $pdo->prepare('INSERT INTO payments (family_group_id, plan_id, reference, amount, method, status, instructions) VALUES (?, ?, ?, ?, ?, "pending", ?)');
        $stmt->execute([
            $familyId,
            (int) $plan['id'],
            $reference,
            $plan['price_monthly'],
            $method,
            $instructions,
        ]);
        respond([
            'success' => true,
            'id' => (int) $pdo->lastInsertId(),
            'reference' => $reference,
            'amount' => $plan['price_monthly'],
            'method' => $method,
            'instructions' => $instructions,
            'qrisPayload' => $qrisPayload,
        ]);
    }

    respond(['success' => false, 'message' => 'Aksi tidak dikenali.'], 404);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    $debugMessage = $environment === 'local'
        ? $error->getMessage()
        : 'Terjadi kesalahan pada server.';
    echo json_encode(['success' => false, 'message' => $debugMessage], JSON_UNESCAPED_UNICODE);
}
