<?php
require __DIR__ . '/lib.php'; pl_post_only(); pl_session(); pl_check_csrf();
if (!pl_rate('login', 12, 600)) pl_json(['error' => 'Muitas tentativas. Aguarde alguns minutos.'], 429);
$in = pl_input(); $email = pl_norm_email((string)($in['email'] ?? '')); $pass = (string)($in['password'] ?? '');
$u = $email ? pl_read_user($email) : null;
if (!$u || empty($u['pass']) || !password_verify($pass, $u['pass'])) {
    if ($u && empty($u['pass'])) pl_json(['error' => 'Esta conta foi criada com o Google. Use o botão "Entrar com o Google".'], 401);
    pl_json(['error' => 'E-mail ou senha incorretos.'], 401);
}
session_regenerate_id(true); $_SESSION['email'] = $email; $_SESSION['csrf'] = bin2hex(random_bytes(16));
pl_json(['ok' => true, 'csrf' => $_SESSION['csrf']]);
