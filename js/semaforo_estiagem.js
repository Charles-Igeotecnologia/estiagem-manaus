/* ==========================================================================
   Semáforo de estiagem — regra única do nível de alerta e das ações por
   categoria de risco. Usado pelo mapa da página inicial (index.html).
   Limiares e leituras vêm de cota.json.
   ========================================================================== */
(function (global) {
    const NIVEIS = ['Normal', 'Atenção', 'Alerta', 'Emergência'];
    const CORES = { 'Normal': '#22c55e', 'Atenção': '#facc15', 'Alerta': '#fb923c', 'Emergência': '#ef4444' };

    // O que cada nível significa para cada categoria de escola (proposta do plano de evolução)
    const ACOES = {
        'Alto': {
            'Normal': 'Rotina normal; acompanhar a cota semanalmente.',
            'Atenção': 'Preparar a contingência: rotas alternativas, combustível, água, material impresso e aviso ao diretor.',
            'Alerta': 'Ativar a contingência: transporte alternativo, entrega de água e merenda, atividades remotas ou impressas.',
            'Emergência': 'Contingência plena e calendário diferenciado (LDB, art. 23, §2º), sem reduzir a carga horária.'
        },
        'Médio': {
            'Normal': 'Rotina normal.',
            'Atenção': 'Monitorar a navegação e o abastecimento.',
            'Alerta': 'Preparar a contingência: rotas, combustível, água e aviso ao diretor.',
            'Emergência': 'Ativar a contingência: transporte alternativo, água e merenda, atividades remotas ou impressas.'
        }
    };

    function velocidadeDescida(cfg) {
        const leit = ((cfg.historico_recente || {}).leituras || []).slice().sort((a, b) => (a[0] < b[0] ? -1 : 1));
        if (leit.length < 2) return 0;
        const ult = leit[leit.length - 1];
        const ref = leit.filter(l => (new Date(ult[0]) - new Date(l[0])) / 864e5 <= 7)[0] || leit[leit.length - 2];
        const dias = Math.max(1, (new Date(ult[0]) - new Date(ref[0])) / 864e5);
        return ((ref[1] - ult[1]) * 100) / dias; // cm/dia (positivo = descendo)
    }

    // Nível pela cota no Porto de Manaus + velocidade de descida; só baixa de nível com folga (regra de saída)
    function calcularNivel(cfg) {
        const L = cfg.limiares, c = cfg.atual.cota_m;
        const subindo = /enchente|subida/i.test(cfg.atual.tendencia || '');
        const folga = subindo ? (L.folga_saida_m || 0) : 0;
        const desc = velocidadeDescida(cfg);
        if (c <= L.emergencia_m + folga) return 'Emergência';
        if (c <= L.alerta_m + folga) return 'Alerta';
        if (c <= L.atencao_m + folga || desc >= L.descida_atencao_cm_dia) return 'Atenção';
        return 'Normal';
    }

    function faixas(cfg) {
        const L = cfg.limiares;
        const f = v => v.toFixed(1).replace('.', ',');
        return [
            { nivel: 'Atenção', gatilho: `cota ≤ ${f(L.atencao_m)} m ou descida ≥ ${L.descida_atencao_cm_dia} cm/dia`, ref: L.referencias ? L.referencias.atencao : '' },
            { nivel: 'Alerta', gatilho: `cota ≤ ${f(L.alerta_m)} m`, ref: L.referencias ? L.referencias.alerta : '' },
            { nivel: 'Emergência', gatilho: `cota ≤ ${f(L.emergencia_m)} m`, ref: L.referencias ? L.referencias.emergencia : '' }
        ];
    }

    global.SemaforoEstiagem = { NIVEIS, CORES, ACOES, calcularNivel, velocidadeDescida, faixas };
})(window);
