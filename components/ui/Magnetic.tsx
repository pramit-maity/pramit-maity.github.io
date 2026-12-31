'use client';

import type { ButtonHTMLAttributes, ReactNode, RefObject } from 'react';
import { useMagnetic } from '@/hooks/useMagnetic';

type Variant = 'primary' | 'glass' | 'ghost';

interface BaseProps {
  children: ReactNode;
  variant?: Variant;
  className?: string;
  strength?: number;
}

interface LinkProps extends BaseProps {
  href: string;
  external?: boolean;
  download?: never;
}

interface ButtonProps
  extends BaseProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> {
  href?: never;
  external?: never;
}

type Props = LinkProps | ButtonProps;

export function Magnetic(props: Props) {
  const { children, variant = 'glass', className = '', strength = 0.16 } = props;
  const { ref, onPointerMove, onPointerLeave } = useMagnetic<HTMLElement>(strength);
  const classes = `btn btn--${variant} specular ${className}`;

  if ('href' in props && typeof props.href === 'string') {
    const external = props.external ?? /^https?:\/\//.test(props.href);
    return (
      <a
        ref={ref as RefObject<HTMLAnchorElement | null>}
        href={props.href}
        className={classes}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  }

  const { variant: _variant, className: _className, strength: _strength, children: _children, ...buttonProps } =
    props as ButtonProps;
  void _variant;
  void _className;
  void _strength;
  void _children;
  return (
    <button
      ref={ref as RefObject<HTMLButtonElement | null>}
      type={buttonProps.type ?? 'button'}
      className={classes}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
