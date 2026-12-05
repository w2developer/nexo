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
                        <Avatar :name="item.aluno?.nome" />
                        <div class="flex flex-col min-w-0">
                            <span class="font-bold text-foreground truncate">
                                {{ formatarNome(item.aluno?.nome) }}
                            </span>
                            <span class="text-xs text-muted-foreground truncate">
                                {{ item.curso?.nome }}
                            </span>
                        </div>
                    </div>
                </TableCell>

                <TableCell class="text-center hidden sm:table-cell">
                    <div class="flex flex-col items-center">
                        <Tooltip :content="`Há ${item.diasAusente} dias sem vir`" position="top">
                            <span class="text-xs text-muted-foreground cursor-help tabular-nums">
                                {{ item.ultimaPresenca ? formatarDataBR(item.ultimaPresenca) : '---' }}
                            </span>
                        </Tooltip>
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
                        <Tooltip :content="item.ultimoContato ? 'Novo Contato' : 'Registrar Contato'" position="top">
                            <Button
                                size="sm"
                                :variant="item.statusContato === 'aguardando' ? 'outline' : 'default'"
                                @click="emit('abrir-contato', item)"
                            >
                                <PhoneCall class="w-3.5 h-3.5" />
                            </Button>
                        </Tooltip>

                        <Button
                            size="sm"
                            variant="outline"
                            class="px-2.5 bg-background border-border text-foreground hover:bg-muted"
                            @click="emit('editar-aluno', item)"
                            title="Editar dados do aluno"
                        >
                            <Edit class="w-4 h-4" />
                        </Button>
                    </div>
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>