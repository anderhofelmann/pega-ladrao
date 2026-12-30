<?php
/**
 * Pega-Ladrão — ranking online das maiores pontuações.
 * GET            → as 20 maiores pontuações (o melhor de cada conta)
 * POST {score, turn, coins} → grava a pontuação de quem está logado, se for o recorde da conta
 * Os dados ficam em data/ranking.json, protegido pelo data/.htaccess.
 * Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';
const MAX_LISTA = 100;
$arq = pl_data_dir() . '/ranking.json';
function ler(string $arq): array { if (!is_file($arq)) return []; $d = json_decode((string)file_get_contents($arq), true); return is_array($d) ? $d : []; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    // a identificação interna da conta não sai do servidor
    pl_json(['lista' => array_map(fn($r) => array_diff_key($r, ['uid' => 1]), array_slice(ler($arq), 0, 20))]);
}
pl_session(); pl_check_csrf();
if (empty($_SESSION['email']) || !($conta = pl_read_user($_SESSION['email']))) pl_json(['error' => 'Entre na sua conta.'], 401);
if (!pl_rate('ranking', 6, 60)) pl_json(['error' => 'Espere alguns segundos.'], 429);
$in = pl_input();
$score = (int)($in['score'] ?? 0); $turn = (int)($in['turn'] ?? 0); $coins = (int)($in['coins'] ?? 0);
if ($turn < 1 || $turn > 200 || $coins < 0 || $coins > 30 * $turn || $score < 1 || $score > pl_max_score($turn, $coins)) pl_json(['error' => 'Pontuação fora do possível.'], 422);
// nome público: primeiro nome + inicial do sobrenome
$partes = preg_split('/\s+/u', trim((string)$conta['name'])) ?: [''];
$nome = $partes[0] . (count($partes) > 1 ? ' ' . mb_substr(end($partes), 0, 1) . '.' : '');
$nome = mb_substr(trim(preg_replace('/[^\p{L}\p{N} ._-]/u', '', $nome) ?? ''), 0, 16);
$uid = (string)$conta['id'];
$f = fopen($arq, 'c+'); if (!$f || !flock($f, LOCK_EX)) pl_json(['error' => 'Não consegui gravar.'], 500);
$lista = json_decode((string)stream_get_contents($f), true) ?: [];
$melhorou = true;
foreach ($lista as $i => $r) if (($r['uid'] ?? '') === $uid) { if ($r['pontos'] >= $score) $melhorou = false; else array_splice($lista, $i, 1); break; }
if ($melhorou) {
    $lista[] = ['nome' => $nome, 'uid' => $uid, 'pontos' => $score, 'turno' => $turn, 'data' => date('Y-m-d')];
    usort($lista, fn($a, $b) => $b['pontos'] <=> $a['pontos']);
    $lista = array_slice($lista, 0, MAX_LISTA);
    ftruncate($f, 0); rewind($f); fwrite($f, json_encode($lista, JSON_UNESCAPED_UNICODE));
}
flock($f, LOCK_UN); fclose($f);
$pos = 0; foreach ($lista as $i => $r) if (($r['uid'] ?? '') === $uid) $pos = $i + 1;
pl_json(['ok' => true, 'melhorou' => $melhorou, 'posicao' => $pos, 'total' => count($lista)]);
