<script setup>
import { cn } from '../../utils/cn';
const props = defineProps({ class: { type: [String, Array, Object], default: '' } });
</script>
<template>
    <div
        :class="
            cn('rounded-lg border border-border bg-card text-card-foreground shadow-xs', props.class)
        "
    >
        <slot></slot>
    </div>
</template>
