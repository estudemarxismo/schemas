import { describe, expect, it } from 'vitest';
import { SITE_CONTENT_SCHEMAS, SITE_CONTENT_FORMAT, type SiteContentType } from '../src/index.js';

/**
 * Payloads de ouro CONGELADOS (smoke de contrato).
 *
 * Cada payload é um exemplo completo e válido de um tipo de conteúdo, gravado
 * literalmente aqui. Se uma alteração futura nos schemas rejeitar qualquer um
 * destes payloads, este teste falha — guardando o contrato contra regressão.
 */

interface GoldenCase {
  label: string;
  type: SiteContentType;
  payload: Record<string, unknown>;
}

const GOLDEN_VALID: GoldenCase[] = [
  // ------------------------------------------------------------------ textos
  {
    label: 'textos — Manifesto Comunista (coautoria, domínio público)',
    type: 'textos',
    payload: {
      titulo: 'Manifesto do Partido Comunista',
      titulo_curto: 'Manifesto Comunista',
      resumo:
        'Panfleto fundador escrito por Marx e Engels em 1848 a pedido da Liga dos Comunistas.',
      autor: 'Karl Marx e Friedrich Engels',
      autor_slug: 'karl-marx-friedrich-engels',
      autores: [
        { nome: 'Karl Marx', slug: 'karl-marx' },
        { nome: 'Friedrich Engels', slug: 'friedrich-engels' },
      ],
      ano: 1848,
      idioma: 'pt-br',
      categoria_principal: 'materialismo-historico',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 25,
      pre_requisitos: ['o-que-e-marxismo'],
      proximo_topico: 'o-capital',
      conceitos_chave: ['luta-de-classes', 'burguesia', 'proletariado'],
      relacionados: ['o-capital'],
      diagramas: [{ id: 'jornada-trabalho', titulo: 'Jornada de trabalho', tipo: 'jornada' }],
      video: {
        id: 'introducao-manifesto',
        youtubeId: 'dQw4w9WgXcQ',
        titulo: 'Introdução ao Manifesto',
        palestrante: 'Equipe Estude Marxismo',
        duracao: '18:40',
        resumo: 'Aula introdutória sobre o contexto histórico e as teses centrais do Manifesto.',
      },
      recursos_externos: [
        {
          kind: 'Aula',
          title: 'Curso de Marxismo',
          source: 'Estude Marxismo',
          description: 'Curso introdutório ao materialismo histórico em dez aulas.',
          href: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        },
      ],
      status: 'publicado',
      licenca: 'Dominio Publico',
      fonte_nome: 'Redação Estude Marxismo',
      tradutores: [],
      transcritores_mia: [],
      revisao_direitos_autorais: true,
    },
  },
  {
    label: 'textos — fonte MIA em rascunho (fonte_url obrigatória)',
    type: 'textos',
    payload: {
      titulo: 'Trabalho Assalariado e Capital',
      resumo:
        'Conferência de Marx de 1847 que antecipa conceitos centrais da crítica da economia política.',
      autor: 'Karl Marx',
      autor_slug: 'karl-marx',
      ano: 1849,
      categoria_principal: 'economia-politica',
      nivel_leitura: 'intermediario',
      tempo_leitura_min: 18,
      status: 'rascunho',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      fonte_url: 'https://www.marxists.org/portugues/marx/1849/04/07.htm',
      transcritores_mia: ['Equipe MIA'],
      revisao_direitos_autorais: true,
    },
  },
  // ---------------------------------------------------------------- analises
  {
    label: 'analises — biografia publicada',
    type: 'analises',
    payload: {
      titulo: 'Quem foi Karl Marx?',
      tipo: 'biografia',
      resumo: 'Perfil biográfico e intelectual de Karl Marx, de Trier a Londres.',
      autor: 'Equipe Estude Marxismo',
      autor_slug: 'equipe-estude-marxismo',
      ano: 2026,
      categoria_principal: 'historia-movimentos',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 12,
      conceitos_chave: ['materialismo-historico'],
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  {
    label: 'analises — dossiê em rascunho',
    type: 'analises',
    payload: {
      titulo: 'Dossiê: A Comuna de Paris',
      titulo_curto: 'Comuna de Paris',
      tipo: 'dossie',
      resumo: 'Dossiê sobre a experiência da Comuna de Paris de 1871 e suas lições políticas.',
      autor: 'Equipe Estude Marxismo',
      autor_slug: 'equipe-estude-marxismo',
      ano: 2026,
      idioma: 'pt-br',
      categoria_principal: 'historia-movimentos',
      nivel_leitura: 'avancado',
      tempo_leitura_min: 30,
      pre_requisitos: ['o-que-e-marxismo'],
      relacionados: ['manifesto-do-partido-comunista'],
      status: 'rascunho',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  // --------------------------------------------------------------- glossario
  {
    label: 'glossario — Mais-valia (publicado)',
    type: 'glossario',
    payload: {
      termo: 'Mais-valia',
      definicao_curta: 'Valor excedente produzido pelo trabalhador e apropriado pelo capitalista.',
      categoria_principal: 'economia-politica',
      nivel_leitura: 'intermediario',
      tempo_leitura_min: 4,
      conceitos_chave: ['lucro', 'trabalho'],
      relacionados: ['capital'],
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  {
    label: 'glossario — Alienação (arquivado)',
    type: 'glossario',
    payload: {
      termo: 'Alienação',
      definicao_curta:
        'Processo pelo qual o trabalhador se torna estranho ao produto e ao sentido do próprio trabalho.',
      categoria_principal: 'filosofia-dialetica',
      nivel_leitura: 'iniciante',
      status: 'arquivado',
      licenca: 'Dominio Publico',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  // ----------------------------------------------------------------- trilhas
  {
    label: 'trilhas — Introdução ao Marxismo (com quiz)',
    type: 'trilhas',
    payload: {
      titulo: 'Introdução ao Marxismo',
      resumo: 'Trilha de entrada para quem nunca leu Marx, com etapas curtas e quizzes.',
      perfil: 'total-iniciante',
      ritmo_sugerido: '15 min/dia',
      tempo_total_min: 90,
      idioma: 'pt-br',
      categoria_principal: 'materialismo-historico',
      pre_requisitos: [],
      etapas: [
        {
          ordem: 1,
          titulo: 'O que é materialismo histórico',
          ref: 'o-que-e-marxismo',
          tempo_min: 15,
          objetivo: 'Compreender a ideia central do materialismo histórico.',
          pergunta_reflexao: 'Como as condições materiais moldam as ideias?',
          quiz: {
            pergunta: 'Qual é o motor da história para Marx?',
            opcoes: ['A luta de classes', 'A geografia', 'A genética'],
            resposta_correta: 0,
            explicacao: 'Para Marx, a história é a história da luta de classes.',
          },
        },
        {
          ordem: 2,
          titulo: 'Mercadoria e valor',
          ref: 'mais-valia',
          tempo_min: 20,
          objetivo: 'Entender mercadoria, valor de uso e valor de troca.',
        },
      ],
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  {
    label: 'trilhas — Capital (avançado, rascunho)',
    type: 'trilhas',
    payload: {
      titulo: 'Capital: os primeiros capítulos',
      resumo: 'Trilha avançada pela crítica da economia política de O Capital.',
      perfil: 'avancado',
      ritmo_sugerido: '1 hora por dia',
      tempo_total_min: 300,
      categoria_principal: 'economia-politica',
      pre_requisitos: ['introducao-ao-marxismo'],
      etapas: [
        {
          ordem: 1,
          titulo: 'A mercadoria',
          ref: 'o-capital',
          tempo_min: 60,
          objetivo: 'Analisar a mercadoria como forma elementar da riqueza capitalista.',
        },
      ],
      status: 'rascunho',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  // ---------------------------------------------------------------- timeline
  {
    label: 'timeline — Manifesto Comunista (1848)',
    type: 'timeline',
    payload: {
      ano: 1848,
      titulo: 'Publicação do Manifesto Comunista',
      titulo_curto: 'Manifesto Comunista',
      subtitulo: 'O panfleto que sintetizou o programa comunista',
      local_publicacao: 'Londres',
      conceito_destaque: 'Luta de classes',
      impacto: 'Tornou-se a obra mais difundida do movimento comunista.',
      trilha_temporal: 'teorico',
      resumo: 'Em fevereiro de 1848, Marx e Engels publicam o Manifesto do Partido Comunista.',
      categoria_principal: 'materialismo-historico',
      conceitos_chave: ['luta-de-classes'],
      relacionados: ['manifesto-do-partido-comunista'],
      status: 'publicado',
      licenca: 'Dominio Publico',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
  {
    label: 'timeline — O Capital (1867, ISOTYPE workday)',
    type: 'timeline',
    payload: {
      ano: 1867,
      ano_fim: 1867,
      titulo: 'Publicação do primeiro volume de O Capital',
      titulo_curto: 'O Capital',
      trilha_temporal: 'historico',
      resumo:
        'Marx publica o primeiro volume de O Capital, sua obra magna de crítica da economia política.',
      categoria_principal: 'economia-politica',
      conceitos_chave: ['mais-valia'],
      explorador_isotype: {
        variant: 'workday',
        titulo_explorador: 'Jornada de trabalho',
        total_horas: 12,
        horas_necessarias: 6,
        rotulo_necessario: 'Trabalho necessário',
        subrotulo_necessario: 'Reprodução da força de trabalho',
        rotulo_excedente: 'Mais-valia',
        subrotulo_excedente: 'Apropriada pelo capitalista',
        legenda_pago: 'Trabalho pago',
        legenda_nao_pago: 'Trabalho não pago',
      },
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    },
  },
];

describe('golden-payloads — contrato congelado por tipo de conteúdo', () => {
  it('tem pelo menos 2 payloads de ouro válidos por tipo de conteúdo', () => {
    const counts = GOLDEN_VALID.reduce<Record<string, number>>((acc, c) => {
      acc[c.type] = (acc[c.type] ?? 0) + 1;
      return acc;
    }, {});
    for (const type of Object.keys(SITE_CONTENT_SCHEMAS) as SiteContentType[]) {
      expect(counts[type], `payloads de ouro para "${type}"`).toBeGreaterThanOrEqual(2);
    }
  });

  for (const golden of GOLDEN_VALID) {
    it(`aceita payload válido: ${golden.label}`, () => {
      const schema = SITE_CONTENT_SCHEMAS[golden.type];
      const parsed = schema.safeParse(golden.payload);
      if (!parsed.success) {
        throw new Error(
          `Payload de ouro rejeitado (${golden.label}):\n${JSON.stringify(parsed.error.issues, null, 2)}`,
        );
      }
      // Defaults de contrato aplicados:
      expect(parsed.data.idioma).toBe('pt-br');
      expect(parsed.data.status).toBeDefined();
      expect(SITE_CONTENT_FORMAT[golden.type]).toMatch(/^(mdx|json)$/);
    });
  }
});

describe('golden-payloads — rejeições que o contrato deve manter', () => {
  it('rejeita conteúdo publicado sem revisão de direitos autorais', () => {
    const result = SITE_CONTENT_SCHEMAS.textos.safeParse({
      titulo: 'Texto sem revisão',
      resumo: 'Resumo suficientemente longo para passar da validação mínima.',
      autor: 'Autor Anônimo',
      autor_slug: 'autor-anonimo',
      ano: 2020,
      categoria_principal: 'teoria-critica',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 5,
      status: 'publicado',
      licenca: 'Dominio Publico',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: false,
    });
    expect(result.success).toBe(false);
  });

  it('rejeita fonte MIA sem fonte_url', () => {
    const result = SITE_CONTENT_SCHEMAS.glossario.safeParse({
      termo: 'Dialética',
      definicao_curta: 'Método de análise das contradições e do movimento da realidade.',
      categoria_principal: 'filosofia-dialetica',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      revisao_direitos_autorais: true,
    });
    expect(result.success).toBe(false);
  });

  it('rejeita trilha com ordem de etapa duplicada', () => {
    const result = SITE_CONTENT_SCHEMAS.trilhas.safeParse({
      titulo: 'Trilha com duplicata',
      resumo: 'Trilha de exemplo com duas etapas de mesma ordem.',
      perfil: 'intermediario',
      ritmo_sugerido: '30 min/dia',
      tempo_total_min: 60,
      categoria_principal: 'filosofia-dialetica',
      etapas: [
        { ordem: 1, titulo: 'Etapa A', ref: 'a', tempo_min: 30, objetivo: 'Objetivo da etapa A.' },
        { ordem: 1, titulo: 'Etapa B', ref: 'b', tempo_min: 30, objetivo: 'Objetivo da etapa B.' },
      ],
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    });
    expect(result.success).toBe(false);
  });

  it('rejeita ISOTYPE workday com horas_necessarias >= total_horas', () => {
    const result = SITE_CONTENT_SCHEMAS.timeline.safeParse({
      ano: 1900,
      titulo: 'Evento com diagrama inválido',
      trilha_temporal: 'historico',
      resumo: 'Evento de exemplo para validar o guard do diagrama ISOTYPE de jornada.',
      categoria_principal: 'economia-politica',
      explorador_isotype: {
        variant: 'workday',
        titulo_explorador: 'Jornada inválida',
        total_horas: 8,
        horas_necessarias: 8,
        rotulo_necessario: 'Necessário',
        subrotulo_necessario: 'Sub necessário',
        rotulo_excedente: 'Excedente',
        subrotulo_excedente: 'Sub excedente',
        legenda_pago: 'Pago',
        legenda_nao_pago: 'Não pago',
      },
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    });
    expect(result.success).toBe(false);
  });
});
