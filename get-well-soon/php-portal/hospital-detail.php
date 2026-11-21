<?php
require_once __DIR__ . '/config.php';

$id = (int)($_GET['id'] ?? 0);
$stmt = $pdo->prepare("SELECT * FROM hospitals WHERE id = ?");
$stmt->execute([$id]);
$hospital = $stmt->fetch();

if (!$hospital) {
    http_response_code(404);
    echo "Hospital not found";
    exit;
}

$deptStmt = $pdo->prepare("
    SELECT s.name FROM hospital_departments hd
    JOIN specialities s ON s.id = hd.speciality_id
    WHERE hd.hospital_id = ?
");
$deptStmt->execute([$id]);
$departments = $deptStmt->fetchAll(PDO::FETCH_COLUMN);

$docStmt = $pdo->prepare("
    SELECT u.full_name, d.degree, s.name AS speciality, d.experience_years
    FROM doctor_hospital dh
    JOIN doctors d ON d.id = dh.doctor_id
    JOIN users u ON u.id = d.user_id
    JOIN specialities s ON s.id = d.speciality_id
    WHERE dh.hospital_id = ? AND d.approval_status = 'Approved'
");
$docStmt->execute([$id]);
$doctors = $docStmt->fetchAll();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title><?= esc($hospital['name']) ?> — Get Well Soon</title>
  <link rel="stylesheet" href="../frontend/assets/css/styles.css">
</head>
<body>
  <header class="topbar">
    <div class="container topbar-inner">
      <a href="index.php" class="brand">Get Well Soon</a>
      <nav class="nav-links">
        <a href="doctors.php">Doctors</a>
        <a href="hospitals.php">Hospitals</a>
        <a href="inquiry.php">Hospital Inquiry</a>
      </nav>
      <a href="inquiry.php?hospital_id=<?= (int)$hospital['id'] ?>" class="btn-primary">Inquire Now</a>
    </div>
  </header>
  <main class="container section">
    <h1><?= esc($hospital['name']) ?></h1>
    <p class="muted"><?= esc($hospital['address']) ?> · <?= esc($hospital['city']) ?> <?= esc($hospital['pincode']) ?></p>
    <p><?= esc($hospital['about']) ?></p>
    <p><strong>Departments:</strong> <?= esc(implode(' · ', $departments)) ?></p>
    <p class="mono"><strong>Reception Telephone:</strong> <a href="tel:<?= esc(str_replace(' ', '', $hospital['reception_phone'])) ?>"><?= esc($hospital['reception_phone']) ?></a></p>

    <h2>Verified Doctors at this Campus</h2>
    <div class="grid-3">
      <?php foreach ($doctors as $doc): ?>
        <article class="card">
          <h3><?= esc($doc['full_name']) ?></h3>
          <p class="muted"><?= esc($doc['speciality']) ?> · <?= esc($doc['degree']) ?></p>
          <p class="mono"><?= (int)$doc['experience_years'] ?> yrs exp</p>
        </article>
      <?php endforeach; ?>
    </div>
  </main>
</body>
</html>
