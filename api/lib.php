<?php
/* PEGA-LADRÃO — utilidades do servidor: contas em arquivos JSON, sessão, CSRF e limite de tentativas.
   Mesmo esquema dos outros jogos (Trilha, Damas, Dominó, H-Racer). Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later */
declare(strict_types=1);
const PL_MAX_BODY = 100000;
const PL_MAX_VALUE = 50000;          // tamanho máximo de cada item guardado
const PL_MAX_USER = 300000;          // tamanho máximo da conta inteira
function pl_data_dir(): string { $d = getenv('PL_DATA_DIR') ?: dirname(__DIR__) . '/data'; foreach ([$d, "$d/users", "$d/rate"] as $x) if (!is_dir($x)) @mkdir($x, 0775, true); return $d; }
/** A pasta data/ precisa aceitar gravação (contas, recordes e ranking ficam nela). */
function pl_data_ok(): bool { $d = pl_data_dir(); return is_dir("$d/users") && is_writable("$d/users") && is_writable("$d/rate"); }
function pl_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('PEGALADRAOSESS');
    // pasta própria: na pasta compartilhada do servidor, a limpeza de outros sites apagava as sessões paradas
    $sd = pl_data_dir() . '/sessions';
    if (!is_dir($sd)) @mkdir($sd, 0700, true);
    if (is_dir($sd) && is_writable($sd)) {
        session_set_save_handler(new class($sd) extends SessionHandler {
            private string $dir;
            public function __construct(string $d) { $this->dir = $d; }
            public function open(string $path, string $name): bool { return parent::open($this->dir, $name); }
            public function gc(int $max_lifetime): int|false { return parent::gc(60 * 60 * 24 * 60); }
        }, true);
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 60, 'path' => rtrim(dirname(dirname((string)($_SERVER['SCRIPT_NAME'] ?? '/api/x.php'))), '/') . '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => $https]);
    @ini_set('session.gc_maxlifetime', (string)(60 * 60 * 24 * 60));
    session_start();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
}
function pl_json($data, int $code = 200): void { http_response_code($code); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function pl_input(): array { $raw = file_get_contents('php://input', false, null, 0, PL_MAX_BODY + 1); if ($raw === false || strlen($raw) > PL_MAX_BODY) pl_json(['error' => 'Requisição grande demais.'], 413); $j = json_decode($raw, true); return is_array($j) ? $j : []; }
function pl_post_only(): void { if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') pl_json(['error' => 'Método não permitido.'], 405); }
function pl_check_csrf(): void { $t = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''; if (empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], (string)$t)) pl_json(['error' => 'Sessão expirada. Recarregue a página.'], 403); }
function pl_norm_email(string $e): string { return strtolower(trim($e)); }
function pl_user_path(string $email): string { return pl_data_dir() . '/users/' . md5(pl_norm_email($email)) . '.json'; }
function pl_read_user(string $email): ?array { $p = pl_user_path($email); if (!is_file($p)) return null; $j = json_decode((string)file_get_contents($p), true); return is_array($j) ? $j : null; }
/** Lê, altera e grava a conta com trava de arquivo. $fn recebe &$u e devolve o resultado. */
function pl_with_user(string $email, callable $fn) {
    $p = pl_user_path($email); if (!is_file($p)) return null; $fp = fopen($p, 'c+'); if (!$fp) return null; flock($fp, LOCK_EX);
    $u = json_decode((string)stream_get_contents($fp), true); if (!is_array($u)) { flock($fp, LOCK_UN); fclose($fp); return null; }
    $r = $fn($u); ftruncate($fp, 0); rewind($fp); fwrite($fp, json_encode($u, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); fflush($fp); flock($fp, LOCK_UN); fclose($fp); return $r;
}
function pl_empty_stats(): array { return ['games' => 0, 'best_score' => 0, 'best_turn' => 0, 'total_score' => 0, 'catches' => 0, 'escapes' => 0, 'coins' => 0, 'seconds' => 0, 'last_result_at' => 0]; }
function pl_create_user(string $name, string $email, ?string $password, string $via = 'senha'): ?array {
    $email = pl_norm_email($email); $p = pl_user_path($email); if (is_file($p)) return null;
    $u = ['id' => bin2hex(random_bytes(6)), 'name' => $name, 'email' => $email, 'pass' => $password === null ? null : password_hash($password, PASSWORD_DEFAULT), 'via' => $via, 'created_at' => time(),
        'stats' => pl_empty_stats(), 'kv' => new stdClass()];
    $fp = fopen($p, 'x'); if (!$fp) return null; fwrite($fp, json_encode($u, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); fclose($fp); return $u;
}
function pl_public_user(array $u): array { return ['id' => $u['id'], 'name' => $u['name'], 'email' => $u['email'], 'via' => $u['via'] ?? 'senha', 'created_at' => (int)($u['created_at'] ?? 0), 'stats' => array_merge(pl_empty_stats(), $u['stats'] ?? []), 'kv' => (object)($u['kv'] ?? [])]; }
function pl_config(): array { $p = pl_data_dir() . '/config.json'; $j = is_file($p) ? json_decode((string)file_get_contents($p), true) : null; return is_array($j) ? $j : []; }
function pl_ip(): string { return (string)($_SERVER['REMOTE_ADDR'] ?? '0'); }
/** Limite de tentativas por IP: $max em $window segundos. Devolve false se estourou. */
function pl_rate(string $bucket, int $max, int $window): bool {
    $f = pl_data_dir() . '/rate/' . md5($bucket . '|' . pl_ip()) . '.json'; $now = time(); $a = [];
    if (is_file($f)) { $j = json_decode((string)file_get_contents($f), true); if (is_array($j)) $a = array_values(array_filter($j, fn($t) => $t > $now - $window)); }
    if (count($a) >= $max) return false; $a[] = $now; @file_put_contents($f, json_encode($a), LOCK_EX); return true;
}
function pl_len(string $s): int { return (int)preg_match_all('/./us', $s); }
function pl_clean_name(string $n): string { $n = trim((string)preg_replace('/\s+/u', ' ', strip_tags($n))); if (pl_len($n) > 30) { preg_match_all('/./us', $n, $m); $n = implode('', array_slice($m[0], 0, 30)); } return $n; }
/** Itens que o jogo guarda na conta: ajustes de som e controles, recorde. */
function pl_valid_key(string $k): bool { return (bool)preg_match('/^pegaladrao\.[a-z0-9][a-z0-9.\-]{0,47}$/', $k); }
/** Maior pontuação possível numa partida: cada turno vale no máximo 500 + 20 por segundo + 150 por turno, mais as sacolas e as vidas extras. */
function pl_max_score(int $turn, int $coins): int { $s = 0; for ($t = 1; $t <= $turn; $t++) $s += 500 + 20 * 60 + 150 * $t; return $s + 100 * $coins; }
