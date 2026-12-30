<?php
/* Pega-Ladrão — guarda na conta os ajustes do jogo e o resultado de cada partida. Copyright (C) 2026 Anderson Höfelmann — GPL-3.0-or-later */
require __DIR__ . '/lib.php'; pl_post_only(); pl_session(); pl_check_csrf();
if (empty($_SESSION['email'])) pl_json(['error' => 'Entre na sua conta.'], 401);
$in = pl_input(); $act = (string)($in['action'] ?? '');
$res = pl_with_user($_SESSION['email'], function (array &$u) use ($in, $act) {
    $u['stats'] = array_merge(pl_empty_stats(), is_array($u['stats'] ?? null) ? $u['stats'] : []);
    if (!isset($u['kv']) || !is_array($u['kv'])) $u['kv'] = [];
    switch ($act) {
        case 'kv': {   // vários itens de uma vez: {items: {chave: texto | null}}
            $items = $in['items'] ?? null; if (!is_array($items) || count($items) > 20) return ['error' => 'Dados inválidos.'];
            foreach ($items as $k => $v) {
                $k = (string)$k; if (!pl_valid_key($k)) return ['error' => 'Item inválido.'];
                if ($v === null) { unset($u['kv'][$k]); continue; }
                if (!is_string($v) || strlen($v) > PL_MAX_VALUE) return ['error' => 'Item grande demais.'];
                $u['kv'][$k] = $v;
            }
            if (strlen(json_encode($u['kv'])) > PL_MAX_USER) return ['error' => 'A conta chegou ao limite de espaço.'];
            return ['ok' => true];
        }
        case 'result': {   // fim de partida
            $st = &$u['stats']; $now = time();
            if ($now - (int)$st['last_result_at'] < 10) return ['error' => 'Resultado repetido.'];
            $score = (int)($in['score'] ?? -1); $turn = (int)($in['turn'] ?? 0); $catches = (int)($in['catches'] ?? -1);
            $escapes = (int)($in['escapes'] ?? -1); $coins = (int)($in['coins'] ?? -1); $secs = (int)($in['seconds'] ?? -1);
            if ($turn < 1 || $turn > 200 || $catches < 0 || $catches >= $turn + 1 || $escapes < 0 || $escapes > 20 || $coins < 0 || $coins > 30 * $turn || $secs < 0 || $secs > 6 * 3600) return ['error' => 'Resultado inválido.'];
            if ($score < 0 || $score > pl_max_score($turn, $coins)) return ['error' => 'Pontuação fora do possível.'];
            $st['games']++; $st['last_result_at'] = $now; $st['total_score'] += $score; $st['catches'] += $catches; $st['escapes'] += $escapes; $st['coins'] += $coins; $st['seconds'] += $secs;
            $novo = $score > (int)$st['best_score']; if ($novo) $st['best_score'] = $score;
            if ($turn > (int)$st['best_turn']) $st['best_turn'] = $turn;
            return ['ok' => true, 'stats' => $st, 'record' => $novo];
        }
        case 'name': {
            $n = pl_clean_name((string)($in['name'] ?? '')); if (pl_len($n) < 2) return ['error' => 'Informe o seu nome (mínimo 2 letras).'];
            $u['name'] = $n; return ['ok' => true, 'name' => $n];
        }
    }
    return ['error' => 'Ação inválida.'];
});
if ($res === null) pl_json(['error' => 'Falha ao acessar a sua conta.'], 500);
pl_json($res, isset($res['error']) ? 422 : 200);
