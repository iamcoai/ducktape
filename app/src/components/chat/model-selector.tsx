'use client';

import * as React from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';

interface Model {
  value: string;
  label: string;
  isDefault: boolean;
  source?: string;
}

interface ModelSelectorProps {
  value: string;
  models: Model[];
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

// Provider display config
const PROVIDER_CONFIG: Record<string, { label: string; color: string }> = {
  openai: { label: 'OpenAI', color: 'bg-emerald-500' },
  anthropic: { label: 'Anthropic', color: 'bg-orange-500' },
  google: { label: 'Google', color: 'bg-blue-500' },
  openrouter: { label: 'OpenRouter', color: 'bg-violet-500' },
  deepseek: { label: 'DeepSeek', color: 'bg-teal-500' },
  mistral: { label: 'Mistral', color: 'bg-amber-500' },
  xai: { label: 'xAI', color: 'bg-neutral-700 dark:bg-neutral-300' },
  together: { label: 'Together', color: 'bg-pink-500' },
  moonshot: { label: 'Moonshot', color: 'bg-indigo-500' },
  huggingface: { label: 'HuggingFace', color: 'bg-yellow-500' },
  venice: { label: 'Venice', color: 'bg-purple-500' },
};

function getProviderKey(modelValue: string): string {
  return modelValue.split('/')[0] ?? 'custom';
}

function getModelName(modelValue: string): string {
  return modelValue.split('/').slice(1).join('/') || modelValue;
}

function getProviderLabel(providerKey: string): string {
  return PROVIDER_CONFIG[providerKey]?.label ?? providerKey.charAt(0).toUpperCase() + providerKey.slice(1);
}

function ProviderDot({ providerKey, className }: { providerKey: string; className?: string }) {
  const color = PROVIDER_CONFIG[providerKey]?.color ?? 'bg-gray-400';
  return <span className={cn('inline-block h-[0.5rem] w-[0.5rem] rounded-full shrink-0', color, className)} />;
}

export function ModelSelector({ value, models, onValueChange, disabled }: ModelSelectorProps) {
  const [open, setOpen] = React.useState(false);

  // Group models by provider
  const grouped = React.useMemo(() => {
    const map = new Map<string, Model[]>();
    for (const model of models) {
      const providerKey = getProviderKey(model.value);
      if (!map.has(providerKey)) map.set(providerKey, []);
      map.get(providerKey)!.push(model);
    }
    // Sort providers: openai first, then alphabetical
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === 'openai') return -1;
      if (b === 'openai') return 1;
      if (a === 'anthropic') return -1;
      if (b === 'anthropic') return 1;
      if (a === 'google') return -1;
      if (b === 'google') return 1;
      return a.localeCompare(b);
    });
  }, [models]);

  const selectedModel = models.find((m) => m.value === value);
  const selectedProviderKey = value ? getProviderKey(value) : null;
  const displayLabel = selectedModel
    ? getModelName(selectedModel.value)
    : 'Kies een AI model';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-[14rem] max-w-full h-[2rem] justify-between gap-[0.375rem] text-[0.8125rem] px-[0.625rem]"
        >
          <span className="flex items-center gap-[0.375rem] min-w-0">
            {selectedProviderKey && <ProviderDot providerKey={selectedProviderKey} />}
            <span className="truncate">{displayLabel}</span>
          </span>
          <ChevronsUpDown className="h-[0.875rem] w-[0.875rem] shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[18rem] p-0" align="start">
        <Command>
          <CommandInput placeholder="Zoek model..." />
          <CommandList>
            <CommandEmpty>Geen modellen gevonden.</CommandEmpty>
            {grouped.map(([providerKey, providerModels], idx) => (
              <React.Fragment key={providerKey}>
                {idx > 0 && <CommandSeparator />}
                <CommandGroup heading={getProviderLabel(providerKey)}>
                  {providerModels.map((model) => (
                    <CommandItem
                      key={model.value}
                      value={model.value}
                      keywords={[model.label, getModelName(model.value), getProviderLabel(providerKey)]}
                      onSelect={(currentValue) => {
                        onValueChange(currentValue);
                        setOpen(false);
                      }}
                    >
                      <ProviderDot providerKey={providerKey} />
                      <span className="truncate flex-1">{getModelName(model.value)}</span>
                      {model.isDefault && (
                        <span className="text-[0.6875rem] text-muted-foreground ml-auto shrink-0">standaard</span>
                      )}
                      <Check
                        className={cn(
                          'shrink-0',
                          value === model.value ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </React.Fragment>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
