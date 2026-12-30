<?php
require __DIR__ . '/lib.php'; pl_post_only(); pl_session(); pl_check_csrf();
if (!pl_rate('reg', 8, 600)) pl_json(['error' => 'Muitas tentativas. Aguarde alguns minutos.'], 429);
$in = pl_input(); $name = pl_clean_name((string)($in['name'] ?? '')); $email = pl_norm_email((string)($in['email'] ?? '')); $pass = (string)($in['password'] ?? '');
if (pl_len($name) < 2) pl_json(['error' => 'Informe o seu nome (mínimo 2 letras).'], 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) pl_json(['error' => 'E-mail inválido.'], 422);
if (strlen($pass) < 6 || strlen($pass) > 100) pl_json(['error' => 'A senha precisa ter de 6 a 100 caracteres.'], 422);
$u = pl_create_user($name, $email, $pass); if (!$u) pl_json(['error' => 'Este e-mail já está cadastrado. Use "Entrar".'], 409);
session_regenerate_id(true); $_SESSION['email'] = $email; $_SESSION['csrf'] = bin2hex(random_bytes(16));
pl_json(['ok' => true, 'csrf' => $_SESSION['csrf']]);
