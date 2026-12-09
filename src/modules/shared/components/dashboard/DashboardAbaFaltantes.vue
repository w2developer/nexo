<script setup>
    import { PhoneCall, Edit, MessageSquare } from '@lucide/vue';
    import { formatarDataBR } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Tooltip from '@/components/ui/Tooltip.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import TableCell from '@/components/ui/TableCell.vue';

    defineProps({
        itens: {
            type: Array,
            required: true
        }
    });

    const emit = defineEmits(['abrir-contato', 'editar-aluno']);

    const formatarTempoAusencia = (dias) => {
        if (typeof dias !== 'number' || Number.isNaN(dias)) return null;
        if (dias <= 0) return 'Hoje';
        return dias === 1 ? 'Há 1 dia' : `Há ${dias} dias`;
    };
</script>

<template>
    <Table>
        <TableHeader class="bg-muted/50">
            <TableRow>
                <TableHead class="pl-4">Aluno / Curso</TableHead>
                <TableHead class="text-center hidden sm:table-cell">Última Presença</TableHead>
                <TableHead class="text-center">Acompanhamento</TableHead>
                <TableHead class="text-end pr-4">Ações</TableHead>
            </TableRow>
        </TableHeader>
        <TableBody>
            <TableRow v-for="item in itens" :key="item.id">
                <TableCell class="pl-4 py-3">
                    <div class="flex items-center gap-3">
                        <Avatar :name="item.aluno?.nome" class="shrink-0" />
                        <div class="flex flex-col min-w-0">
                            <span class="font-bold text-foreground truncate">
                                {{ formatarNome(item.aluno?.nome) }}
                            </span>
                            <span class="text-xs text-muted-foreground truncate">
                                {{ item.curso?.nome }}
                            </span>
                            <span
                                v-if="formatarTempoAusencia(item.diasAusente)"
                                class="sm:hidden text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums"
                            >
                                {{ formatarTempoAusencia(item.diasAusente) }} sem vir
                            </span>
                        </div>
                    </div>
                </TableCell>

                <TableCell class="text-center hidden sm:table-cell">
                    <div class="flex flex-col items-center gap-0.5 tabular-nums">
                        <span class="text-xs font-medium text-foreground">
                            {{ item.ultimaPresenca ? formatarDataBR(item.ultimaPresenca) : 'Sem registro' }}
                        </span>
                        <span
                            v-if="formatarTempoAusencia(item.diasAusente)"
                            class="text-[11px] font-medium text-rose-600 dark:text-rose-400"
                        >
                            {{ formatarTempoAusencia(item.diasAusente) }}
                        </span>
                    </div>
                </TableCell>

                <TableCell class="text-center">
                    <div class="flex flex-col items-center gap-1">
                        <Badge
                            v-if="item.statusContato === 'sem_contato'"
                            variant="ghost"
                            class="text-[10px]"
                        >
                            Nenhum Contato
                        </Badge>

                        <Badge
                            v-else-if="item.statusContato === 'rechamada'"
                            variant="warning"
                            class="text-[10px]"
                        >
                            Não retornou
                        </Badge>

                        <Badge
                            v-else
                            variant="success"
                            class="text-[10px]"
                        >
                            Contatado
                        </Badge>

                        <button
                            v-if="item.ultimoContato"
                            type="button"
                            @click="emit('abrir-contato', item)"
                            class="text-[11px] text-muted-foreground hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 cursor-pointer transition-colors mt-0.5 tabular-nums"
                            title="Clique para ver o histórico de observações"
                        >
                            <MessageSquare class="w-3 h-3" />
                            <span>{{ formatarDataBR(item.ultimoContato) }} ({{ item.historicoContatos.length }}x)</span>
                        </button>
                    </div>
                </TableCell>

                <TableCell class="pr-4 py-2 text-end">
                    <div class="flex items-center justify-end gap-2">
                        <Tooltip :content="item.ultimoContato ? 'Novo contato' : 'Registrar contato'" position="top">
                            <Button
                                size="sm"
                                variant="outline"
                                :aria-label="item.ultimoContato ? 'Registrar novo contato' : 'Registrar contato'"
                                class="px-2.5 transition-colors"
                                :class="
                                    item.statusContato === 'aguardando'
                                        ? 'bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                                        : 'border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary'
                                "
                                @click="emit('abrir-contato', item)"
                            >
                                <PhoneCall class="w-3.5 h-3.5" />
                            </Button>
                        </Tooltip>

                        <Tooltip content="Editar dados do aluno" position="top">
                            <Button
                                size="sm"
                                variant="outline"
                                aria-label="Editar dados do aluno"
                                class="px-2.5 bg-background border-border text-foreground hover:bg-muted"
                                @click="emit('editar-aluno', item)"
                            >
                                <Edit class="w-4 h-4" />
                            </Button>
                        </Tooltip>
                    </div>
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>