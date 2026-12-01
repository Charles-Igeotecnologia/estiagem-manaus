/* ==========================================================================
   Classificação de cenário dos poços — regra única do portal
   Usada por pocos/index.html e mapa.html (não duplicar esta regra).

   O cenário é PROPOSTO automaticamente a partir do total de poços e de
   palavras-chave no campo OBSERVAÇÃO. Só orienta decisões depois de
   validado por técnico (arquivo pocos/validacao_pocos.csv).
   ========================================================================== */
(function (global) {
    const REGRAS = [
        { cenario: 'Crítico', teste: r => r._total === 0, texto: 'Nenhum poço registrado (total = 0)' },
        { cenario: 'Crítico', padrao: /condenad|desativad/, texto: 'Observação indica poço condenado ou desativado' },
        { cenario: 'Atenção', padrao: /assoread|risco de perder|risco de perda|barranco/, texto: 'Observação indica assoreamento ou risco de perda' },
        { cenario: 'Atenção', padrao: /aguardando|precisa(ndo)? de|cacimba/, texto: 'Observação indica pendência ou uso de cacimba' }
    ];

    function intBR(v) {
        const n = parseInt(String(v || '').replace(/[^\d-]/g, ''), 10);
        return isNaN(n) ? 0 : n;
    }

    function normalizar(t) {
        return (t || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
    }

    // Retorna { cenario, regra, trecho } — trecho é a palavra que disparou a regra
    function classificarPoco(row) {
        const obs = (row['OBSERVAÇÃO'] || '').toLowerCase();
        const ctx = { _total: intBR(row['TOTAL POÇOS']) };
        for (const r of REGRAS) {
            if (r.teste && r.teste(ctx)) return { cenario: r.cenario, regra: r.texto, trecho: '' };
            if (r.padrao) {
                const m = obs.match(r.padrao);
                if (m) return { cenario: r.cenario, regra: r.texto, trecho: m[0] };
            }
        }
        return { cenario: 'Normal', regra: 'Nenhum sinal de risco na observação', trecho: '' };
    }

    // CSV simples separado por ";" (sem aspas), com cabeçalho
    function parseCSV(texto) {
        const linhas = texto.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() !== '');
        if (!linhas.length) return [];
        const cab = linhas[0].split(';').map(c => c.trim());
        return linhas.slice(1).map(l => {
            const v = l.split(';');
            const o = {};
            cab.forEach((c, i) => { o[c] = (v[i] || '').trim(); });
            return o;
        });
    }

    // Lê pocos/validacao_pocos.csv → { NOME_NORMALIZADO: {cenario, validado_por, data, justificativa} }
    async function carregarValidacoes(caminho) {
        try {
            const resp = await fetch(caminho + '?v=' + Date.now());
            if (!resp.ok) return {};
            const mapa = {};
            parseCSV(await resp.text()).forEach(r => {
                if (r.ESCOLA && r.CENARIO_VALIDADO) {
                    mapa[normalizar(r.ESCOLA)] = {
                        cenario: r.CENARIO_VALIDADO,
                        validado_por: r.VALIDADO_POR || '',
                        data: r.DATA_VALIDACAO || '',
                        justificativa: r.JUSTIFICATIVA || ''
                    };
                }
            });
            return mapa;
        } catch (e) {
            return {};
        }
    }

    // Preenche row._cenario, row._regra, row._trecho, row._cenarioProposto, row._validacao
    function aplicarCenario(row, validacoes) {
        const prop = classificarPoco(row);
        const val = (validacoes || {})[normalizar(row['ESCOLA (COORDENADA)'])];
        row._cenarioProposto = prop.cenario;
        row._regra = prop.regra;
        row._trecho = prop.trecho;
        row._validacao = val || null;
        row._cenario = val ? val.cenario : prop.cenario;
        return row;
    }

    function textoStatus(row) {
        if (!row._validacao) return 'Proposto automaticamente (aguardando validação técnica)';
        const v = row._validacao;
        return `Validado por ${v.validado_por || 'técnico'}${v.data ? ' em ' + v.data : ''}` +
            (v.cenario !== row._cenarioProposto ? ` (proposta automática era "${row._cenarioProposto}")` : '');
    }

    global.ClassificacaoPocos = { classificarPoco, aplicarCenario, carregarValidacoes, parseCSV, normalizar, textoStatus, intBR };
})(window);
