import { EntityType } from '../../shared/types';

interface Props {
  type: EntityType;
  size?: number;
}

export function EntityIcon({ type, size = 14 }: Props) {
  const config: Record<EntityType, { bg: string; letter: string; radius: string }> = {
    Class: { bg: '#d97706', letter: 'C', radius: '50%' },
    ObjectProperty: { bg: '#2563eb', letter: 'O', radius: '3px' },
    DataProperty: { bg: '#16a34a', letter: 'D', radius: '3px' },
    Individual: { bg: '#7c3aed', letter: 'I', radius: '2px' },
  };

  const { bg, letter, radius } = config[type];

  return (
    <span
      title={type}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: bg,
        color: '#ffffff',
        fontSize: Math.max(9, Math.floor(size * 0.65)),
        fontWeight: 700,
        flexShrink: 0,
        lineHeight: 1,
      }}
    >
      {letter}
    </span>
  );
}
