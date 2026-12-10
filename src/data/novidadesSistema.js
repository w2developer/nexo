/**
 * Catalogo de atualizacoes do NexoZ exibido exclusivamente para a equipe
 * (professor, secretaria e admin).
 *
 * Convencao:
 * - Manter sempre da atualizacao mais recente para a mais antiga.
 * - Cada entrada precisa de um `id` unico e estavel (usado para controle de leitura).
 * - Cada item dentro de `itens` define quais perfis devem visualiza-lo.
 * - `tipo` aceito: 'novo' | 'melhoria' | 'ajuste'
 */

export const NOVIDADES_SISTEMA = [
    {
        id: '2026-12-pacote-melhorias',
        versao: 'Atualização de Dezembro',
        data: '10/12/2026',
        resumo: 'Novos recursos para a rotina das aulas, preferências salvas por usuário e visual padronizado nas telas de gestão.',
        itens: [
            {
                tipo: 'novo',
                titulo: 'Backup de Aula na área do aluno',
                descricao:
                    'Os alunos agora contam com a aba "Backup de Aula" no menu Meus Arquivos para salvar e baixar arquivos entre aulas (compactação automática em .zip, limite de 5 MB, 1 backup ativo por aluno e validade de 30 dias), sem depender de login em nuvens externas no laboratório.',
                perfis: ['professor', 'admin']
            },
            {
                tipo: 'novo',
                titulo: 'Nova aba de Preferências de Usuários',
                descricao:
                    'Tema (claro/escuro), exibição de nomes em maiúsculo em todas as telas e a reorganização automática da lista de presença agora ficam salvos na sua conta em qualquer computador pelo menu Sistema > Preferências.',
                perfis: ['professor', 'secretaria', 'admin'],
                rotaPorPerfil: {
                    professor: '/professor/preferencias',
                    secretaria: '/secretaria/preferencias'
                },
                rotuloAcao: 'Abrir Preferências'
            },
            {
                tipo: 'melhoria',
                titulo: 'Telas de gestão mais limpas e ágeis',
                descricao:
                    'Dashboard, Marcar Presença, Controle de Alunos, Concluídos, Rematrícula, Cadastrar Aluno, Validação de Atividades e Gestão de Conteúdo foram padronizadas em largura total, com filtros integrados, menus contextuais e melhor usabilidade no celular.',
                perfis: ['professor', 'secretaria', 'admin'],
                rotaPorPerfil: {
                    professor: '/professor/dashboard',
                    secretaria: '/secretaria/dashboard'
                },
                rotuloAcao: 'Ver Dashboard'
            }
        ]
    }
];