<?php
require __DIR__ . '/lib.php'; pl_post_only(); pl_session(); pl_check_csrf();
$_SESSION = []; session_regenerate_id(true); $_SESSION['csrf'] = bin2hex(random_bytes(16));
pl_json(['ok' => true, 'csrf' => $_SESSION['csrf']]);
