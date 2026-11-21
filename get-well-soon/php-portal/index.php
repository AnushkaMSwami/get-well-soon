<?php
require_once __DIR__ . '/config.php';

$cities = $pdo->query("SELECT DISTINCT city FROM hospitals ORDER BY city ASC")->fetchAll(PDO::FETCH_COLUMN);
$specialities = $pdo->query("SELECT name FROM specialities ORDER BY name ASC")->fetchAll(PDO::FETCH_COLUMN);
$topDoctors = $pdo->query("SELECT * FROM v_top_doctors LIMIT 6")->fetchAll();
$hospitals = $pdo->query("
    SELECT h.*, (SELECT image_url FROM hospital_images hi WHERE hi.hospital_id = h.id AND hi.is_primary = 1 LIMIT 1) AS primary_image
    FROM hospitals h ORDER BY h.rating DESC LIMIT 4
")->fetchAll();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Get Well Soon — Public Health Checkup Portal</title>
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
    <section class="hero-card">
      <h1>Online Health Checkup Booking &amp; Specialist Directory</h1>
      <p>Browse verified doctors and partner hospitals across Indian cities directly from the MySQL directory.</p>
      <form action="doctors.php" method="GET" class="search-row">
        <select name="city">
          <option value="">All Cities</option>
          <?php foreach ($cities as $c): ?>
            <option value="<?= esc($c) ?>"><?= esc($c) ?></option>
          <?php endforeach; ?>
        </select>
        <select name="speciality">
          <option value="">All Specialities</option>
          <?php foreach ($specialities as $s): ?>
            <option value="<?= esc($s) ?>"><?= esc($s) ?></option>
          <?php endforeach; ?>
        </select>
        <button type="submit" class="btn-primary">Find Doctors</button>
      </form>
    </section>

    <section class="section">
      <h2>Top Verified Doctors</h2>
      <div class="grid-3">
        <?php foreach ($topDoctors as $d): ?>
          <article class="card">
            <h3><?= esc($d['full_name']) ?></h3>
            <p class="muted"><?= esc($d['speciality']) ?> · <?= esc($d['degree']) ?></p>
            <p class="mono">Age <?= (int)$d['age'] ?> · <?= (int)$d['experience_years'] ?> yrs exp · ★ <?= esc($d['rating']) ?></p>
            <p><?= esc($d['working_hospital_name']) ?> (<?= esc($d['city']) ?>)</p>
          </article>
        <?php endforeach; ?>
      </div>
    </section>

    <section class="section">
      <h2>Partner Hospitals</h2>
      <div class="grid-4">
        <?php foreach ($hospitals as $h): ?>
          <article class="card">
            <h3><a href="hospital-detail.php?id=<?= (int)$h['id'] ?>"><?= esc($h['name']) ?></a></h3>
            <p class="muted"><?= esc($h['city']) ?> · ★ <?= esc($h['rating']) ?></p>
            <p><?= esc($h['address']) ?></p>
            <p class="mono"><a href="tel:<?= esc(str_replace(' ', '', $h['reception_phone'])) ?>"><?= esc($h['reception_phone']) ?></a></p>
          </article>
        <?php endforeach; ?>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container">Get Well Soon · About · Contact · Privacy Policy</div>
  </footer>
</body>
</html>
