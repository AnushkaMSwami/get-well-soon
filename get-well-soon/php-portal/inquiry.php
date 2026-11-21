<?php
require_once __DIR__ . '/config.php';

$statusMessage = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $hospitalId = (int)($_POST['hospital_id'] ?? 0);
    $callerName = trim($_POST['caller_name'] ?? '');
    $callerPhone = trim($_POST['caller_phone'] ?? '');
    $message = trim($_POST['inquiry_message'] ?? '');

    if ($hospitalId > 0 && $callerName !== '' && $callerPhone !== '' && $message !== '') {
        $stmt = $pdo->prepare("INSERT INTO hospital_inquiries (hospital_id, caller_name, caller_phone, inquiry_message) VALUES (?, ?, ?, ?)");
        $stmt->execute([$hospitalId, $callerName, $callerPhone, $message]);
        $statusMessage = 'Your inquiry has been logged for the hospital reception desk.';
    }
}

$hospitals = $pdo->query("SELECT id, name, city, reception_phone FROM hospitals ORDER BY name ASC")->fetchAll();
$selectedId = (int)($_GET['hospital_id'] ?? 0);
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Hospital Inquiry — Get Well Soon</title>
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
    <h1>Hospital Reception Inquiry</h1>
    <?php if ($statusMessage !== ''): ?>
      <p class="notice"><?= esc($statusMessage) ?></p>
    <?php endif; ?>
    <form method="POST" class="card form-stack">
      <label>Select Hospital
        <select name="hospital_id" required>
          <?php foreach ($hospitals as $h): ?>
            <option value="<?= (int)$h['id'] ?>" <?= $selectedId === (int)$h['id'] ? 'selected' : '' ?>>
              <?= esc($h['name']) ?> (<?= esc($h['city']) ?> · <?= esc($h['reception_phone']) ?>)
            </option>
          <?php endforeach; ?>
        </select>
      </label>
      <label>Your Full Name
        <input type="text" name="caller_name" required>
      </label>
      <label>Contact Mobile
        <input type="tel" name="caller_phone" required>
      </label>
      <label>Inquiry Details
        <textarea name="inquiry_message" rows="3" required></textarea>
      </label>
      <button type="submit" class="btn-primary">Submit Reception Inquiry</button>
    </form>
  </main>
</body>
</html>
