<?php
require __DIR__ . '/lib.php'; pl_session();
if (!pl_data_ok()) pl_json(['error' => 'Falta permissão de gravação na pasta "data" do jogo. No gerenciador de arquivos da hospedagem, dê permissão 755 (ou 775) às pastas data, data/users e data/rate.', 'csrf' => $_SESSION['csrf']], 500);
$cfg = pl_config(); $out = ['logged' => false, 'csrf' => $_SESSION['csrf'], 'google_client_id' => (string)($cfg['google_client_id'] ?? '')];
if (!empty($_SESSION['email'])) { $u = pl_read_user($_SESSION['email']); if ($u) { $out['logged'] = true; $out['user'] = pl_public_user($u); } else { unset($_SESSION['email']); } }
pl_json($out);
