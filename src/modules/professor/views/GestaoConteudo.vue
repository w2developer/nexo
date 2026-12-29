<script setup>
    import { ref, computed, markRaw, defineAsyncComponent, onMounted } from 'vue';
    import { supabase } from '@/lib/supabase';
    import { Plus, Layers, FolderOpen, BookOpen, ClipboardList } from '@lucide/vue';

    import Button from '@/components/ui/Button.vue';

    const AbaAuxiliares = defineAsyncComponent(() => import('../components/AbaAuxiliares.vue'));
    const AbaApostilas = defineAsyncComponent(() => import('../components/AbaApostilas.vue'));
    const AbaAtividades = defineAsyncComponent(() => import('../components/AbaAtividades.vue'));

    const abaAtiva = ref('auxiliares');
    const abaRef = ref(null);
    const contadores = ref({});

    const atualizarTotal = (abaId, total) => {
        contadores.value[abaId] = total;
    };

    // Registro central de abas com handlers isolados para evitar conflito em Realtime
    const abas = [
        {
            id: 'auxiliares',
            label: 'Auxiliares',
            icone: markRaw(FolderOpen),
            botaoPrincipal: 'Novo Arquivo',
            component: markRaw(AbaAuxiliares),
            onUpdateTotal: (total) => atualizarTotal('auxiliares', total)
        },
        {
            id: 'apostilas',
            label: 'Apostilas',
            icone: markRaw(BookOpen),
            botaoPrincipal: 'Nova Apostila',
            component: markRaw(AbaApostilas),
            onUpdateTotal: (total) => atualizarTotal('apostilas', total)
        },
        {
            id: 'atividades',
            label: 'Atividades',
            icone: markRaw(ClipboardList),
            botaoPrincipal: 'Nova Atividade',
            component: markRaw(AbaAtividades),
            onUpdateTotal: (total) => atualizarTotal('atividades', total)
        }
    ];

    const abaAtual = computed(() => {
        return abas.find(aba => aba.id === abaAtiva.value) || abas[0];
    });

    const formatarLabelAba = (aba) => {
        const total = contadores.value[aba.id];
        return total !== undefined ? `${aba.label} (${total})` : aba.label;
    };

    const abrirNovoItem = () => {
        abaRef.value?.abrirModalNovo?.();
    };

    const abrirModulos = () => {
        abaRef.value?.abrirModalModulos?.();
    };

    // Carrega os totais iniciais das tres abas sem baixar registros completos
    const carregarContadoresIniciais = async () => {
        try {
            const [resAux, resApo, resAti] = await Promise.all([
                supabase.from('arquivo_auxiliar').select('id', { count: 'exact', head: true }),
                supabase.from('apostila').select('id', { count: 'exact', head: true }),
                supabase.from('atividade').select('id', { count: 'exact', head: true })
            ]);

            if (!resAux.error && typeof resAux.count === 'number' && contadores.value.auxiliares === undefined) {
                contadores.value.auxiliares = resAux.count;
            }
            if (!resApo.error && typeof resApo.count === 'number' && contadores.value.apostilas === undefined) {
                contadores.value.apostilas = resApo.count;
            }
            if (!resAti.error && typeof resAti.count === 'number' && contadores.value.atividades === undefined) {
                contadores.value.atividades = resAti.count;
            }
        } catch (err) {
            console.error('Erro ao carregar contadores iniciais de conteúdo:', err);
        }
    };

    onMounted(() => {
        carregarContadoresIniciais();
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabecalho Limpo da Pagina com Acoes Principais -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Gestão de Conteúdo
                </h1>
                <p class="text-xs sm:text-sm text-muted-foreground">
                    Gerencie arquivos auxiliares, apostilas e atividades disponíveis aos alunos.
                </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                    v-if="abaAtiva === 'atividades'"
                    variant="outline"
                    size="sm"
                    class="h-9 bg-background border-border text-foreground hover:bg-muted"
                    @click="abrirModulos"
                >
                    <Layers class="w-4 h-4 mr-1.5" />
                    Gerenciar Módulos
                </Button>

                <Button
                    variant="default"
                    size="sm"
                    class="h-9"
                    @click="abrirNovoItem"
                >
                    <Plus class="w-4 h-4 mr-1.5" />
                    {{ abaAtual.botaoPrincipal }}
                </Button>
            </div>
        </div>

        <!-- Conteudo Dinamico da Aba Ativa (recebe os botoes das abas via slot) -->
        <KeepAlive>
            <component
                :is="abaAtual.component"
                :key="abaAtual.id"
                ref="abaRef"
                @update-total="abaAtual.onUpdateTotal"
            >
                <template #abas>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                            v-for="aba in abas"
                            :key="aba.id"
                            size="sm"
                            class="h-9 px-3 text-xs whitespace-nowrap"
                            :variant="abaAtiva === aba.id ? 'default' : 'outline'"
                            @click="abaAtiva = aba.id"
                        >
                            <component :is="aba.icone" class="w-3.5 h-3.5 mr-1.5" />
                            {{ formatarLabelAba(aba) }}
                        </Button>
                    </div>
                </template>
            </component>
        </KeepAlive>
    </div>
</template>