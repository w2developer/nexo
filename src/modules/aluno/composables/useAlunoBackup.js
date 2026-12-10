import { ref, computed } from 'vue';
import { supabase } from '@/lib/supabase';
import { toast } from '@/composables/useToast';
import { useAlunoSessao } from './useAlunoSessao';
import { prepararPacoteBackupZip } from '../utils/backupZip';

const BUCKET_BACKUP = 'backup-aluno';
const DIAS_EXPIRACAO = 30;
const TEMPO_URL_ASSINADA_SEGUNDOS = 60;

const gerarCaminhoStorage = (idAluno) => {
    const sufixoAleatorio = Math.random().toString(36).slice(2, 8);
    return `${idAluno}/${Date.now()}-${sufixoAleatorio}.zip`;
};

export function useAlunoBackup() {
    const { alunoId, carregarSessaoAluno } = useAlunoSessao();

    const backup = ref(null);
    const carregando = ref(false);
    const salvando = ref(false);
    const baixando = ref(false);
    const excluindo = ref(false);
    const etapaEnvio = ref(''); // 'compactando' | 'enviando' | 'finalizando' | ''
    const progressoCompactacao = ref(0);
    const erro = ref('');

    // Garante o ID do aluno mesmo antes do onMounted do AlunoLayout executar
    const garantirAlunoId = () => {
        if (alunoId.value) return alunoId.value;
        const sessao = carregarSessaoAluno();
        return sessao?.id || null;
    };

    const ocupado = computed(() => {
        return salvando.value || baixando.value || excluindo.value;
    });

    const possuiBackup = computed(() => Boolean(backup.value?.caminho_arquivo));

    const infoExpiracao = computed(() => {
        if (!backup.value?.atualizado_em) return null;

        const atualizadoEm = new Date(backup.value.atualizado_em);
        if (Number.isNaN(atualizadoEm.getTime())) return null;

        const msPorDia = 24 * 60 * 60 * 1000;
        const dataExpiracao = new Date(atualizadoEm.getTime() + DIAS_EXPIRACAO * msPorDia);
        const diffMs = dataExpiracao.getTime() - Date.now();
        const diasRestantes = Math.max(0, Math.ceil(diffMs / msPorDia));

        return {
            diasRestantes,
            dataExpiracao,
            proximoDeExpirar: diasRestantes > 0 && diasRestantes <= 5,
            expirado: diffMs <= 0
        };
    });

    // Consulta o backup ativo do aluno autenticado
    const carregarBackup = async (silencioso = false) => {
        const idAluno = garantirAlunoId();
        if (!idAluno) {
            erro.value = 'Sessão do aluno inválida ou expirada. Faça login novamente.';
            backup.value = null;
            return null;
        }

        if (!silencioso) carregando.value = true;
        erro.value = '';

        try {
            const { data, error } = await supabase
                .from('aluno_backup')
                .select(
                    'aluno_id, caminho_arquivo, nome_download, tamanho_bytes, quantidade_arquivos, nomes_arquivos, criado_em, atualizado_em'
                )
                .eq('aluno_id', idAluno)
                .maybeSingle();

            if (error) throw error;

            backup.value = data || null;
            return backup.value;
        } catch (err) {
            console.error('Erro ao carregar backup do aluno:', err);
            erro.value = 'Não foi possível carregar as informações do seu backup.';
            toast.error('Erro', erro.value);
            return null;
        } finally {
            if (!silencioso) carregando.value = false;
        }
    };

    // Compacta, envia o novo .zip, atualiza o banco e remove o arquivo anterior
    const enviarBackup = async (fileList) => {
        if (ocupado.value) return false;

        const idAluno = garantirAlunoId();
        if (!idAluno) {
            toast.error('Sessão expirada', 'Entre novamente com seu código para salvar o backup.');
            return false;
        }

        salvando.value = true;
        erro.value = '';
        progressoCompactacao.value = 0;
        etapaEnvio.value = 'compactando';

        const caminhoAnterior = backup.value?.caminho_arquivo || null;
        let novoCaminho = null;
        let uploadConcluido = false;

        try {
            // 1. Validacao e compactacao no frontend
            const pacote = await prepararPacoteBackupZip(fileList, (percentual) => {
                progressoCompactacao.value = percentual;
            });

            // 2. Upload do novo .zip no bucket privado
            etapaEnvio.value = 'enviando';
            novoCaminho = gerarCaminhoStorage(idAluno);

            const { error: erroUpload } = await supabase.storage
                .from(BUCKET_BACKUP)
                .upload(novoCaminho, pacote.blob, {
                    contentType: 'application/zip',
                    cacheControl: '3600',
                    upsert: false
                });

            if (erroUpload) throw erroUpload;
            uploadConcluido = true;

            // 3. Registra ou atualiza a linha 1:1 na tabela aluno_backup
            etapaEnvio.value = 'finalizando';

            const { data: registroAtualizado, error: erroBanco } = await supabase
                .from('aluno_backup')
                .upsert(
                    {
                        aluno_id: idAluno,
                        caminho_arquivo: novoCaminho,
                        nome_download: pacote.nomeDownload,
                        tamanho_bytes: pacote.tamanhoBytes,
                        quantidade_arquivos: pacote.quantidadeArquivos,
                        nomes_arquivos: pacote.nomesArquivos
                    },
                    { onConflict: 'aluno_id' }
                )
                .select(
                    'aluno_id, caminho_arquivo, nome_download, tamanho_bytes, quantidade_arquivos, nomes_arquivos, criado_em, atualizado_em'
                )
                .single();

            if (erroBanco) throw erroBanco;

            // 4. Remove o .zip anterior somente apos confirmar persistencia no banco
            if (caminhoAnterior && caminhoAnterior !== novoCaminho) {
                const { error: erroRemocaoAntigo } = await supabase.storage
                    .from(BUCKET_BACKUP)
                    .remove([caminhoAnterior]);

                if (erroRemocaoAntigo) {
                    console.warn('Não foi possível remover o backup anterior do Storage:', erroRemocaoAntigo);
                }
            }

            backup.value = registroAtualizado;

            toast.success(
                caminhoAnterior ? 'Backup substituído' : 'Backup salvo',
                `Arquivo "${pacote.nomeDownload}" pronto para a próxima aula.`
            );

            return true;
        } catch (err) {
            console.error('Erro ao salvar backup do aluno:', err);

            // Rollback: se o arquivo subiu mas falhou ao gravar no banco, evita arquivo orfao
            if (uploadConcluido && novoCaminho) {
                await supabase.storage
                    .from(BUCKET_BACKUP)
                    .remove([novoCaminho])
                    .catch((rollbackErr) => {
                        console.warn('Falha no rollback do arquivo no Storage:', rollbackErr);
                    });
            }

            const mensagem = err?.message || 'Não foi possível salvar seu backup. Tente novamente.';
            erro.value = mensagem;
            toast.error('Falha no backup', mensagem);
            return false;
        } finally {
            salvando.value = false;
            etapaEnvio.value = '';
            progressoCompactacao.value = 0;
        }
    };

    // Gera URL assinada temporaria e dispara o download com o nome original do .zip
    const baixarBackup = async () => {
        if (ocupado.value || !backup.value?.caminho_arquivo) return false;

        baixando.value = true;
        erro.value = '';

        try {
            const nomeArquivo = backup.value.nome_download || 'backup-aula.zip';

            const { data, error } = await supabase.storage
                .from(BUCKET_BACKUP)
                .createSignedUrl(backup.value.caminho_arquivo, TEMPO_URL_ASSINADA_SEGUNDOS, {
                    download: nomeArquivo
                });

            if (error || !data?.signedUrl) {
                throw error || new Error('Não foi possível gerar o link de download.');
            }

            const link = document.createElement('a');
            link.href = data.signedUrl;
            link.download = nomeArquivo;
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            toast.success('Download iniciado', `Baixando "${nomeArquivo}".`);
            return true;
        } catch (err) {
            console.error('Erro ao baixar backup do aluno:', err);
            const mensagem = 'Não foi possível baixar o backup. Tente novamente.';
            erro.value = mensagem;
            toast.error('Erro no download', mensagem);
            return false;
        } finally {
            baixando.value = false;
        }
    };

    // Remove o arquivo fisico no Storage e o registro de metadados na tabela
    const excluirBackup = async () => {
        if (ocupado.value || !backup.value?.caminho_arquivo) return false;

        const idAluno = garantirAlunoId();
        if (!idAluno) {
            toast.error('Sessão expirada', 'Entre novamente com seu código para excluir o backup.');
            return false;
        }

        excluindo.value = true;
        erro.value = '';

        try {
            const { error: erroStorage } = await supabase.storage
                .from(BUCKET_BACKUP)
                .remove([backup.value.caminho_arquivo]);

            if (erroStorage) throw erroStorage;

            const { error: erroBanco } = await supabase
                .from('aluno_backup')
                .delete()
                .eq('aluno_id', idAluno);

            if (erroBanco) throw erroBanco;

            backup.value = null;
            toast.success('Backup excluído', 'Seu arquivo foi removido com sucesso.');
            return true;
        } catch (err) {
            console.error('Erro ao excluir backup do aluno:', err);
            const mensagem = 'Não foi possível excluir o backup. Tente novamente.';
            erro.value = mensagem;
            toast.error('Erro ao excluir', mensagem);
            return false;
        } finally {
            excluindo.value = false;
        }
    };

    return {
        backup,
        carregando,
        salvando,
        baixando,
        excluindo,
        ocupado,
        possuiBackup,
        etapaEnvio,
        progressoCompactacao,
        infoExpiracao,
        erro,
        carregarBackup,
        enviarBackup,
        baixarBackup,
        excluirBackup
    };
}