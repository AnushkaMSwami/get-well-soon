<?php
require_once __DIR__ . '/config.php';

$city = trim($_GET['city'] ?? '');
$sql = "
    SELECT h.*, (SELECT image_url FROM hospital_images hi WHERE hi.hospital_id = h.id AND hi.is_primary = 1 LIMIT 1) AS primary_image
    FROM hospitals h
";
$params = [];
if ($city !== '') {
    $sql .= " WHERE LOWER(h.city) = LOWER(?)";
    $params[] = $city;
}
$sql .= " ORDER BY h.rating DESC";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$hospitals = $stmt->fetchAll();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Hospitals — Get Well Soon</title>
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
    <h1>Hospital Listing</h1>
    <div class="grid-3">
      <?php foreach ($hospitals as $h): ?>
        <article class="card">
          <h3><a href="hospital-detail.php?id=<?= (int)$h['id'] ?>"><?= esc($h['name']) ?></a></h3>
          <p class="muted"><?= esc($h['city']) ?>, <?= esc($h['state']) ?> · ★ <?= esc($h['rating']) ?></p>
          <p><?= esc($h['address']) ?></p>
          <p class="mono">Reception: <a href="tel:<?= esc(str_replace(' ', '', $h['reception_phone'])) ?>"><?= esc($h['reception_phone']) ?></a></p>
        </article>
      <?php endforeach; ?>
    </div>
  </main>
</body>
</html>
