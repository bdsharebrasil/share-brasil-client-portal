import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface ComboboxItem {
  id: string;
  label: string;
  grupo?: string;
  badge?: string;
  descricao?: string;
}

interface SearchableComboboxProps {
  items: ComboboxItem[];
  value: string;
  onChange: (value: string, label: string) => void;
  onSearchChange?: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  loadingMessage?: string;
  isLoading?: boolean;
  icon?: React.ReactNode;
  disabled?: boolean;
  clearable?: boolean;
  selectedLabel?: string;
  className?: string;
  popoverClassName?: string;
}

export function SearchableCombobox({
  items,
  value,
  onChange,
  onSearchChange,
  placeholder = "Selecione...",
  searchPlaceholder = "Buscar...",
  emptyMessage = "Nenhum item encontrado.",
  loadingMessage = "Buscando...",
  isLoading = false,
  icon,
  disabled = false,
  clearable = false,
  selectedLabel,
  className,
  popoverClassName,
}: SearchableComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [searchValue, setSearchValue] = React.useState("");
  const selectedItem = items.find((item) => item.id === value);
  const filteredItems = items.filter((item) =>
    item.label.toLocaleLowerCase().includes(searchValue.toLocaleLowerCase()),
  );

  const changeSearch = (next: string) => {
    setSearchValue(next);
    onSearchChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-12 w-full justify-between rounded-xl border-input bg-background/40 px-3.5 text-left font-normal hover:bg-surface-2",
            value ? "text-foreground" : "text-muted-foreground",
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 px-0.5">
            {icon ? <span className="shrink-0 text-muted-foreground">{icon}</span> : null}
            <span className="truncate">
              {selectedLabel || selectedItem?.label || value || placeholder}
            </span>
          </span>
          <ChevronsUpDown className="-ml-[11px] size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn(
          "z-[10000] max-h-[calc(100dvh-1rem)] w-[var(--radix-popover-trigger-width)] overflow-hidden p-0",
          popoverClassName,
        )}
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={searchValue}
            onValueChange={changeSearch}
          />
          <CommandList className="max-h-[min(50dvh,320px)] overflow-y-auto">
            {isLoading ? <CommandEmpty>{loadingMessage}</CommandEmpty> : null}
            {!isLoading && filteredItems.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">{emptyMessage}</div>
            ) : null}
            <CommandGroup>
              {clearable && value ? (
                <CommandItem
                  value="__clear_selection__"
                  onSelect={() => {
                    onChange("", "");
                    changeSearch("");
                  }}
                >
                  Limpar seleção
                </CommandItem>
              ) : null}
              {!isLoading
                ? filteredItems.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.label}
                      onSelect={() => {
                        onChange(item.id, item.label);
                        changeSearch("");
                        setOpen(false);
                      }}
                      className="min-h-11 cursor-pointer gap-2"
                    >
                      <Check
                        className={cn(
                          "size-4 shrink-0",
                          value === item.id ? "text-primary opacity-100" : "opacity-0",
                        )}
                      />
                      <span className="min-w-0 truncate">{item.label}</span>
                      {item.badge ? (
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {item.badge}
                        </span>
                      ) : null}
                    </CommandItem>
                  ))
                : null}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
