<script setup>
    import { computed } from 'vue';
    import {
        ChevronDown,
        MinusCircle,
        Clock,
        FileCheck,
        CheckCircle,
        Check
    } from '@lucide/vue';
    import Dropdown from '@/components/ui/Dropdown.vue';

    const props = defineProps({
        status: {
            type: String,
            default: 'nao_solicitado'
        },
        mostrarDicaConcluirFila: {
            type: Boolean,
            default: false
        }
    });

    const emit = defineEmits(['alterar']);

    const OPCOES_STATUS = [
        {
            valor: 'nao_solicitado',
            label: 'Não Solicitado',
            icone: MinusCircle,
            triggerClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/25 hover:bg-rose-500/15',
            itemClass: 'text-rose-700 dark:text-rose-400 hover:bg-rose-500/10'
        },
        {
            valor: 'pendente',
            label: 'Pendente',
            icone: Clock,
            triggerClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25 hover:bg-amber-500/15',
            itemClass: 'text-amber-700 dark:text-amber-400 hover:bg-amber-500/10'
        },
        {
            valor: 'emitido',
            label: 'Emitido',
            icone: FileCheck,
            triggerClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/25 hover:bg-sky-500/15',
            itemClass: 'text-sky-700 dark:text-sky-400 hover:bg-sky-500/10'
        },
        {
            valor: 'entregue',
            label: 'Entregue',
            icone: CheckCircle,
            triggerClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20',
            itemClass: 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 border-t border-border'
        }
    ];

    const statusNormalizado = computed(() => {
        return (props.status || 'nao_solicitado').toLowerCase();
    });

    const configAtual = computed(() => {
        return OPCOES_STATUS.find(op => op.valor === statusNormalizado.value) || OPCOES_STATUS[0];
    });

    const selecionarStatus = (novoStatus) => {
        if (novoStatus === statusNormalizado.value) return;
        emit('alterar', novoStatus);
    };
</script>

<template>
    <Dropdown>
        <template #trigger>
            <button
                type="button"
                class="inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap transition-colors shadow-xs cursor-pointer"
                :class="configAtual.triggerClass"
                title="Alterar status do certificado"
            >
                <span>{{ configAtual.label }}</span>
                <ChevronDown class="w-3 h-3 opacity-75 shrink-0" />
            </button>
        </template>

        <template #content>
            <div class="px-3 py-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider bg-muted/50 border-b border-border">
                Status do Certificado
            </div>

            <button
                v-for="opcao in OPCOES_STATUS"
                :key="opcao.valor"
                type="button"
                class="w-full flex items-center justify-between gap-2 text-left px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer"
                :class="opcao.itemClass"
                @click="selecionarStatus(opcao.valor)"
            >
                <span class="flex items-center gap-2 min-w-0">
                    <component :is="opcao.icone" class="w-3.5 h-3.5 shrink-0" />
                    <span class="truncate">
                        {{
                            opcao.valor === 'entregue' && mostrarDicaConcluirFila
                                ? 'Entregue (concluir fila)'
                                : opcao.label
                        }}
                    </span>
                </span>

                <Check
                    v-if="statusNormalizado === opcao.valor"
                    class="w-3.5 h-3.5 shrink-0"
                />
            </button>
        </template>
    </Dropdown>
</template>