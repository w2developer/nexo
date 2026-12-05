<script setup>
    import { formatarDataBR } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';

    import Avatar from '@/components/ui/Avatar.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import TableCell from '@/components/ui/TableCell.vue';
    import SeletorStatusCertificado from '@/modules/shared/components/SeletorStatusCertificado.vue';

    defineProps({
        itens: {
            type: Array,
            required: true
        }
    });

    const emit = defineEmits(['alterar-certificado']);
</script>

<template>
    <Table>
        <TableHeader class="bg-muted/50">
            <TableRow>
                <TableHead class="pl-4">Aluno / Curso</TableHead>
                <TableHead class="text-center hidden sm:table-cell">Data de Conclusão</TableHead>
                <TableHead class="text-end pr-4">Certificado</TableHead>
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

                <TableCell class="text-center hidden sm:table-cell text-sm text-muted-foreground tabular-nums">
                    {{ formatarDataBR(item.data_conclusao) }}
                </TableCell>

                <TableCell class="pr-4 py-2 text-end">
                    <div class="flex justify-end">
                        <SeletorStatusCertificado
                            :status="item.situacao_certificado"
                            mostrar-dica-concluir-fila
                            @alterar="(novoStatus) => emit('alterar-certificado', { matriculaId: item.id, novoStatus })"
                        />
                    </div>
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>