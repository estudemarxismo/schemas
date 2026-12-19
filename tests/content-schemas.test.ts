import { describe, expect, it } from 'vitest';
import {
  CATEGORY_META,
  CONTENT_TYPES,
  FONTES_ORIGEM,
  SITE_CONTENT_FORMAT,
  SITE_CONTENT_SCHEMAS,
  USER_ROLES,
  WEBMASTER_AREAS,
  authorRefSchema,
  formatAuthorsList,
  normalizeContentSlug,
  parseAuthorsFromPayload,
  resolveContentRelativePath,
  validateSiteContentPayload,
} from '../src/index.js';

describe('@estudemarxismo/shared — contratos base e schemas de conteúdo', () => {
  it('define os 3 papéis editoriais e administrativos esperados', () => {
    expect(USER_ROLES).toEqual(['escritor', 'revisor', 'webmaster']);
  });

  it('cobre todos os tipos de conteúdo e áreas do Webmaster (incluindo cabeçalho e rodapé)', () => {
    expect(CONTENT_TYPES).toEqual(['textos', 'analises', 'glossario', 'trilhas', 'timeline']);
    expect(WEBMASTER_AREAS).toContain('header');
    expect(WEBMASTER_AREAS).toContain('footer');
    expect(Object.keys(CATEGORY_META)).toHaveLength(6);
    expect(CATEGORY_META['questao-nacional-colonial']).toBeDefined();
  });

  it('expõe os 5 schemas de coleção e seus formatos (mdx/json)', () => {
    expect(Object.keys(SITE_CONTENT_SCHEMAS)).toEqual([
      'textos',
      'analises',
      'glossario',
      'trilhas',
      'timeline',
    ]);
    expect(SITE_CONTENT_FORMAT).toEqual({
      textos: 'mdx',
      analises: 'mdx',
      glossario: 'mdx',
      trilhas: 'json',
      timeline: 'json',
    });
  });

  it('resolve corretamente caminhos relativos .mdx e .json compatíveis com estudemarxismo/site', () => {
    expect(resolveContentRelativePath('textos', 'manifesto-comunista')).toBe(
      'src/content/textos/pt-br/manifesto-comunista.mdx',
    );
    expect(resolveContentRelativePath('glossario', 'mais-valia')).toBe(
      'src/content/glossario/pt-br/mais-valia.mdx',
    );
    expect(resolveContentRelativePath('trilhas', 'introducao-marxismo')).toBe(
      'src/content/trilhas/pt-br/introducao-marxismo.json',
    );
    expect(resolveContentRelativePath('timeline', '1848-manifesto')).toBe(
      'src/content/timeline/pt-br/1848-manifesto.json',
    );
    expect(resolveContentRelativePath('analises', 'vida-de-marx', 'es')).toBe(
      'src/content/analises/es/vida-de-marx.mdx',
    );
  });

  it('valida regras de proveniência (MIA + revisão de direitos autorais) e quizzes de trilhas', () => {
    const missingMiaUrl = validateSiteContentPayload('glossario', {
      termo: 'Mais-valia',
      definicao_curta: 'Valor excedente produzido pelo trabalhador não remunerado pelo capital.',
      categoria_principal: 'economia-politica',
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      revisao_direitos_autorais: false,
    });

    expect(missingMiaUrl.success).toBe(false);
    if (!missingMiaUrl.success) {
      expect(missingMiaUrl.fieldErrors.revisao_direitos_autorais?.[0]).toContain(
        'revisao_direitos_autorais: true',
      );
      expect(missingMiaUrl.fieldErrors.fonte_url?.[0]).toContain('fonte_url é obrigatória');
    }

    const invalidQuiz = validateSiteContentPayload('trilhas', {
      titulo: 'Trilha Inicial',
      resumo: 'Percurso introdutório ao materialismo histórico.',
      perfil: 'total-iniciante',
      ritmo_sugerido: '15 min/dia',
      tempo_total_min: 45,
      categoria_principal: 'materialismo-historico',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
      etapas: [
        {
          ordem: 1,
          titulo: 'Etapa 1',
          ref: 'manifesto-comunista',
          tempo_min: 20,
          objetivo: 'Compreender luta de classes.',
          quiz: {
            pergunta: 'Qual é o motor da história segundo o Manifesto?',
            opcoes: ['A luta de classes', 'A geografia'],
            resposta_correta: 3, // índice fora do range
            explicacao:
              'A abertura do capítulo I afirma que a história é a história da luta de classes.',
          },
        },
      ],
    });
    expect(invalidQuiz.success).toBe(false);
    if (!invalidQuiz.success) {
      expect(invalidQuiz.fieldErrors['etapas.0.quiz.resposta_correta']?.[0]).toContain(
        'índice válido',
      );
    }

    // Soft Delete no site: aceita status "arquivado" e "excluido" + deleted_at ISO
    const softDeletedSite = validateSiteContentPayload('textos', {
      titulo: 'Obra Despublicada Logicamente',
      resumo: 'Registro preservado no Git com status excluido para nunca haver remoção física.',
      autor: 'Karl Marx',
      autor_slug: 'karl-marx',
      ano: 1848,
      categoria_principal: 'materialismo-historico',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 10,
      status: 'excluido',
      deleted_at: '2026-12-15T14:00:00.000Z',
      licenca: 'Dominio Publico',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    });
    expect(softDeletedSite.success).toBe(true);

    // Múltiplos autores (#27): formatação, parsing retrocompatível e validação Zod
    expect(
      formatAuthorsList([
        { nome: 'Karl Marx' },
        { nome: 'Friedrich Engels' },
        { nome: 'Vladimir Lenin' },
      ]),
    ).toBe('Karl Marx, Friedrich Engels e Vladimir Lenin');

    expect(
      parseAuthorsFromPayload({
        autor: 'Karl Marx e Friedrich Engels',
        autor_slug: 'marx-engels',
      }),
    ).toEqual([
      { nome: 'Karl Marx', slug: 'karl-marx' },
      { nome: 'Friedrich Engels', slug: 'friedrich-engels' },
    ]);

    const multiAuthorValid = validateSiteContentPayload('textos', {
      titulo: 'Manifesto do Partido Comunista',
      resumo: 'Obra fundadora do materialismo histórico escrita em coautoria em 1848.',
      autor: 'Karl Marx e Friedrich Engels',
      autor_slug: 'karl-marx-friedrich-engels',
      autores: [
        { nome: 'Karl Marx', slug: 'karl-marx' },
        { nome: 'Friedrich Engels', slug: 'friedrich-engels' },
      ],
      ano: 1848,
      categoria_principal: 'materialismo-historico',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 14,
      status: 'publicado',
      licenca: 'Dominio Publico',
      fonte_nome: 'Redação Estude Marxismo',
      revisao_direitos_autorais: true,
    });
    expect(multiAuthorValid.success).toBe(true);
  });

  it('aplica .trim() em authorRefSchema.nome (divergência CMS×site reconciliada no lado mais estrito)', () => {
    const parsed = authorRefSchema.parse({ nome: '  Karl Marx  ', slug: 'karl-marx' });
    expect(parsed.nome).toBe('Karl Marx');
  });

  it('rejeita nome de autor com menos de 2 caracteres após trim', () => {
    const result = authorRefSchema.safeParse({ nome: '  A  ', slug: 'a' });
    expect(result.success).toBe(false);
  });
});

describe('normalizeContentSlug — remove QUALQUER prefixo de locale (Issue #58)', () => {
  it('remove os 3 idiomas suportados (pt-br, es, en)', () => {
    expect(normalizeContentSlug('pt-br/mais-valia.mdx')).toBe('mais-valia');
    expect(normalizeContentSlug('es/vida-de-marx.mdx')).toBe('vida-de-marx');
    expect(normalizeContentSlug('en/o-capital.mdx')).toBe('o-capital');
  });

  it('remove prefixos de locale futuros (subtags/regiões)', () => {
    expect(normalizeContentSlug('en-us/state-and-revolution.mdx')).toBe('state-and-revolution');
    expect(normalizeContentSlug('es-419/dossie.json')).toBe('dossie');
    expect(normalizeContentSlug('fr/introduction.mdx')).toBe('introduction');
    expect(normalizeContentSlug('ZH-HANS/mao.mdx')).toBe('mao');
  });

  it('remove extensão e normaliza separadores Windows sem tocar no slug', () => {
    expect(normalizeContentSlug('pt-br\\mais-valia.mdx')).toBe('mais-valia');
    expect(normalizeContentSlug('glossario/mais-valia.mdx')).toBe('glossario/mais-valia');
    expect(normalizeContentSlug('o-capital')).toBe('o-capital');
  });

  it('não remove um segmento que parece slug (não é um locale de 2 letras)', () => {
    expect(normalizeContentSlug('abc/def.mdx')).toBe('abc/def');
    expect(normalizeContentSlug('materialismo-historico/o-capital.mdx')).toBe(
      'materialismo-historico/o-capital',
    );
  });
});

describe('Issue #52 — copyright auditável: fonte_origem, créditos MIA+CC BY-SA e obra_terceiros', () => {
  const baseGlossario = {
    termo: 'Mais-valia',
    definicao_curta: 'Valor excedente produzido pelo trabalhador não remunerado pelo capital.',
    categoria_principal: 'economia-politica' as const,
    status: 'publicado' as const,
    revisao_direitos_autorais: true,
  };

  it('expõe o enum canônico de origem (mia/autoral/outro)', () => {
    expect(FONTES_ORIGEM).toEqual(['mia', 'autoral', 'outro']);
  });

  it('rejeita valor de fonte_origem fora do enum', () => {
    const result = validateSiteContentPayload('glossario', {
      ...baseGlossario,
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Qualquer',
      fonte_origem: 'arquivo-marxista', // fora do enum
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.fonte_origem?.[0]).toBeTruthy();
    }
  });

  it('exige créditos (tradutores/transcritores) quando a origem declarada é MIA + CC BY-SA', () => {
    const result = validateSiteContentPayload('glossario', {
      ...baseGlossario,
      licenca: 'CC BY-SA 4.0',
      fonte_origem: 'mia',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      fonte_url: 'https://www.marxists.org/portugues/marx/index.htm',
      // sem tradutores nem transcritores_mia
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.tradutores?.[0]).toContain('exige crédito a tradutores');
      expect(result.fieldErrors.transcritores_mia?.[0]).toContain('exige crédito a tradutores');
    }
  });

  it('aceita MIA + CC BY-SA com tradutor OU transcritor informado', () => {
    const comTradutor = validateSiteContentPayload('glossario', {
      ...baseGlossario,
      licenca: 'CC BY-SA 4.0',
      fonte_origem: 'mia',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      fonte_url: 'https://www.marxists.org/portugues/marx/index.htm',
      tradutores: ['Tradutor Voluntário'],
    });
    expect(comTradutor.success).toBe(true);

    const comTranscritor = validateSiteContentPayload('glossario', {
      ...baseGlossario,
      licenca: 'CC BY-SA 4.0',
      fonte_origem: 'mia',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      fonte_url: 'https://www.marxists.org/portugues/marx/index.htm',
      transcritores_mia: ['Transcritor Voluntário'],
    });
    expect(comTranscritor.success).toBe(true);
  });

  it('a origem declarada "mia" substitui a heurística: exige fonte_url', () => {
    const result = validateSiteContentPayload('glossario', {
      ...baseGlossario,
      licenca: 'Dominio Publico',
      fonte_origem: 'mia',
      fonte_nome: 'Acervo qualquer sem a sigla',
      // sem fonte_url
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.fonte_url?.[0]).toContain('fonte_url é obrigatória');
    }
  });

  it('origem "autoral" não dispara a regra MIA (mesmo com "MIA" no fonte_nome)', () => {
    const result = validateSiteContentPayload('analises', {
      titulo: 'Biografia de Karl Marx',
      tipo: 'biografia',
      resumo: 'Síntese biográfica autoral com referência ao acervo do MIA.',
      autor: 'Equipe Estude Marxismo',
      autor_slug: 'equipe-estude-marxismo',
      ano: 2026,
      categoria_principal: 'materialismo-historico',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 8,
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_origem: 'autoral',
      fonte_nome: 'Autoral — Estude Marxismo (com referência biográfica ao MIA)',
      revisao_direitos_autorais: true,
    });
    // Sem fonte_url e sem tradutores: autorais não exigem nada disso.
    expect(result.success).toBe(true);
  });

  it('preserva a regra histórica para o acervo LEGADO (sem fonte_origem): MIA por regex exige fonte_url', () => {
    const result = validateSiteContentPayload('glossario', {
      ...baseGlossario,
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Marxists Internet Archive (MIA)',
      transcritores_mia: ['Equipe MIA'],
      // sem fonte_url e sem fonte_origem
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.fonte_url?.[0]).toContain('fonte_url é obrigatória');
    }
  });

  it('não quebra conteúdo legado "Autoral — … MIA" sem créditos (compatibilidade de leitura)', () => {
    const result = validateSiteContentPayload('analises', {
      titulo: 'Guia autoral',
      tipo: 'guia',
      resumo: 'Guia de leitura autoral que cita o acervo do MIA.',
      autor: 'Equipe Estude Marxismo',
      autor_slug: 'equipe-estude-marxismo',
      ano: 2026,
      categoria_principal: 'economia-politica',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 8,
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_nome: 'Autoral — Estude Marxismo (com referência ao MIA)',
      fonte_url: 'https://www.marxists.org/portugues/marx/index.htm',
      revisao_direitos_autorais: true,
    });
    expect(result.success).toBe(true);
  });

  it('obra_terceiros: true força tipo "guia" no schema de análise', () => {
    const comoDossie = validateSiteContentPayload('analises', {
      titulo: 'Obra de terceiros',
      tipo: 'dossie',
      resumo: 'Reprodução integral de obra de terceiros publicada indevidamente como dossiê.',
      autor: 'Equipe Estude Marxismo',
      autor_slug: 'equipe-estude-marxismo',
      ano: 2026,
      categoria_principal: 'teoria-critica',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 8,
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_origem: 'outro',
      fonte_nome: 'Obra de terceiros',
      obra_terceiros: true,
      revisao_direitos_autorais: true,
    });
    expect(comoDossie.success).toBe(false);
    if (!comoDossie.success) {
      expect(comoDossie.fieldErrors.tipo?.[0]).toContain("exige tipo 'guia'");
    }

    const comoGuia = validateSiteContentPayload('analises', {
      titulo: 'Obra de terceiros',
      tipo: 'guia',
      resumo: 'Reprodução de obra de terceiros publicada corretamente como guia de leitura.',
      autor: 'Equipe Estude Marxismo',
      autor_slug: 'equipe-estude-marxismo',
      ano: 2026,
      categoria_principal: 'teoria-critica',
      nivel_leitura: 'iniciante',
      tempo_leitura_min: 8,
      status: 'publicado',
      licenca: 'CC BY-SA 4.0',
      fonte_origem: 'outro',
      fonte_nome: 'Obra de terceiros',
      obra_terceiros: true,
      revisao_direitos_autorais: true,
    });
    expect(comoGuia.success).toBe(true);
  });
});
