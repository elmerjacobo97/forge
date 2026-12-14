import { Item, ItemContent, ItemMedia } from "@/components/ui/item";

interface StatItemProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}

export function StatItem({ icon, label, value }: StatItemProps) {
  return (
    <Item size="sm">
      <ItemMedia
        variant="icon"
        className="size-8 rounded-md bg-muted text-muted-foreground"
      >
        {icon}
      </ItemMedia>
      <ItemContent>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-pixel text-2xl leading-tight tabular-nums">{value}</p>
      </ItemContent>
    </Item>
  );
}
