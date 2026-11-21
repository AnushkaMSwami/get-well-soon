<?php
require_once __DIR__ . '/config.php';

$city = trim($_GET['city'] ?? '');
$speciality = trim($_GET['speciality'] ?? '');

$sql = "SELECT * FROM v_top_doctors WHERE 1=1";
$params = [];
if ($city !== '') {
    $sql .= " AND LOWER(city) = LOWER(?)";
    $params[] = $city;
}
if ($speciality !== '') {
    $sql .= " AND LOWER(speciality) = LOWER(?)";
    $params[] = $speciality;
}

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$doctors = $stmt->fetchAll();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Doctor Directory — Get Well Soon</title>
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
      <a href="../frontend/patient/dashboard.html" class="btn-primary">Book Appointment</a>
    </div>
  </header>
  <main class="container section">
    <h1>Verified Doctor Directory</h1>
    <div class="grid-3">
      <?php foreach ($doctors as $d): ?>
        <article class="card">
          <h3><?= esc($d['full_name']) ?></h3>
          <p class="muted"><?= esc($d['speciality']) ?> · <?= esc($d['degree']) ?></p>
          <p class="mono">Age <?= (int)$d['age'] ?> · <?= (int)$d['experience_years'] ?> yrs · Fee ₹<?= (int)$d['consultation_fee'] ?></p>
          <p><?= esc($d['working_hospital_name']) ?> (<?= esc($d['city']) ?>)</p>
        </article>
      <?php endforeach; ?>
    </div>
  </main>
</body>
</html>
