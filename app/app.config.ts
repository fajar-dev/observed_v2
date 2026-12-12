const controls = {
  xs: {
    base: 'h-control-xs px-space-sm py-space-xs text-xs gap-space-xs',
    leadingIcon: 'size-icon-xs',
    trailingIcon: 'size-icon-xs'
  },
  sm: {
    base: 'h-control-sm px-space-md py-space-xs text-sm gap-space-sm',
    leadingIcon: 'size-icon-sm',
    trailingIcon: 'size-icon-sm'
  },
  md: {
    base: 'h-control-md px-space-lg py-space-sm text-sm gap-space-sm',
    leadingIcon: 'size-icon-md',
    trailingIcon: 'size-icon-md'
  },
  lg: {
    base: 'h-control-lg px-space-lg py-space-sm text-base gap-space-sm',
    leadingIcon: 'size-icon-md',
    trailingIcon: 'size-icon-md'
  },
  xl: {
    base: 'h-control-xl px-space-xl py-space-sm text-base gap-space-md',
    leadingIcon: 'size-icon-lg',
    trailingIcon: 'size-icon-lg'
  }
}
const fieldVariants = {
  soft: 'text-highlighted placeholder:text-muted bg-accented/60 hover:bg-accented/75 focus:bg-accented/75 disabled:bg-elevated dark:bg-accented dark:hover:bg-accented dark:focus:bg-accented dark:disabled:bg-elevated'
}
const field = {
  slots: { base: 'rounded-md font-normal' },
  variants: {
    size: controls,
    variant: fieldVariants
  },
  compoundVariants: [
    {
      size: 'md' as const,
      class: 'md:text-sm'
    }
  ],
  defaultVariants: {
    size: 'md' as const,
    variant: 'soft' as const
  }
}
const dialogOverlay = 'bg-overlay backdrop-blur-subtle'
const dialogSlots = {
  header:
    'min-h-none px-space-lg pt-space-lg pb-space-sm pe-space-page sm:px-space-lg sm:pe-space-page',
  body: 'px-space-lg pt-space-sm pb-space-lg sm:px-space-lg sm:pt-space-sm sm:pb-space-lg',
  footer:
    'justify-end gap-space-sm px-space-lg pt-none pb-space-lg sm:px-space-lg sm:pt-none sm:pb-space-lg',
  title: 'font-heading text-heading font-semibold',
  close: 'top-space-md end-space-md'
}
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'blue',
      neutral: 'neutral'
    },
    button: {
      slots: { base: 'cursor-pointer justify-center rounded-md font-medium' },
      variants: { size: controls },
      compoundVariants: [
        {
          size: 'xs',
          square: true,
          class: 'size-control-xs p-none'
        },
        {
          size: 'sm',
          square: true,
          class: 'size-control-sm p-none'
        },
        {
          size: 'md',
          square: true,
          class: 'size-control-md p-none'
        },
        {
          size: 'lg',
          square: true,
          class: 'size-control-lg p-none'
        },
        {
          size: 'xl',
          square: true,
          class: 'size-control-xl p-none'
        }
      ],
      defaultVariants: {
        size: 'md',
        variant: 'solid'
      }
    },
    input: field,
    inputTags: {
      slots: {
        base: 'rounded-md min-h-control-md',
        input: 'text-sm placeholder:text-muted',
        item: 'rounded-sm bg-primary/10 text-primary ring-none px-space-sm py-space-xxs'
      },
      variants: {
        variant: fieldVariants,
        size: {
          md: { base: 'min-h-control-md px-space-md py-space-sm gap-space-xs text-sm' }
        }
      },
      defaultVariants: {
        size: 'md',
        variant: 'soft'
      }
    },
    inputDate: field,
    inputNumber: field,
    inputMenu: {
      ...field,
      slots: {
        ...field.slots,
        content: 'rounded-lg ring ring-muted shadow-popover'
      }
    },
    select: {
      ...field,
      slots: {
        ...field.slots,
        placeholder: 'text-muted',
        content: 'rounded-lg ring ring-muted shadow-popover'
      }
    },
    selectMenu: {
      ...field,
      slots: {
        ...field.slots,
        placeholder: 'text-muted',
        content: 'rounded-lg ring ring-muted shadow-popover'
      }
    },
    textarea: {
      slots: { base: 'rounded-md text-sm leading-relaxed' },
      variants: { variant: fieldVariants },
      defaultVariants: {
        size: 'md',
        variant: 'soft'
      }
    },
    formField: {
      slots: {
        label: 'text-sm font-medium',
        description: 'text-sm',
        hint: 'text-xs',
        help: 'text-xs',
        error: 'text-xs',
        container: 'mt-space-sm'
      },
      defaultVariants: { size: 'md' }
    },
    pinInput: {
      variants: { variant: fieldVariants },
      defaultVariants: { variant: 'soft' }
    },
    card: {
      defaultVariants: { variant: 'outline' },
      variants: {
        variant: {
          outline: { root: 'bg-default dark:bg-elevated ring ring-muted divide-none shadow-card' }
        }
      },
      slots: {
        root: 'rounded-xl',
        header: 'p-space-lg sm:p-space-xl',
        body: 'p-space-lg sm:p-space-xl',
        footer: 'px-space-lg py-space-md sm:px-space-xl',
        title: 'font-heading text-heading font-semibold',
        description: 'text-sm text-muted'
      }
    },
    pageHeader: {
      slots: {
        root: 'border-none py-space-sm',
        title: 'font-heading text-title sm:text-title font-semibold tracking-tight',
        description:
          'mt-space-sm font-sans text-sm sm:text-sm font-normal leading-relaxed tracking-normal text-muted',
        links: 'flex flex-wrap items-center gap-space-sm'
      }
    },
    modal: {
      variants: {
        fullscreen: { false: { content: 'divide-none ring ring-muted' } },
        overlay: { true: { overlay: dialogOverlay } }
      },
      slots: {
        ...dialogSlots,
        content: 'rounded-xl shadow-dialog'
      }
    },
    slideover: {
      slots: {
        ...dialogSlots,
        overlay: dialogOverlay,
        content: 'divide-none sm:ring sm:ring-muted sm:shadow-dialog'
      }
    },
    tabs: {
      variants: { orientation: { horizontal: { list: 'w-fit max-w-full' } } },
      slots: {
        root: 'min-w-none max-w-full items-start',
        list: 'w-fit max-w-full gap-space-xs overflow-x-auto rounded-lg bg-elevated p-space-xs',
        trigger: 'h-control-sm shrink-none rounded-md px-space-md py-space-xs text-sm font-medium',
        leadingIcon: 'size-icon-sm',
        indicator: 'rounded-md shadow-card'
      },
      compoundVariants: [
        {
          color: 'neutral',
          variant: 'pill',
          class: {
            indicator: 'bg-default',
            trigger: 'data-[state=active]:text-highlighted'
          }
        }
      ],
      defaultVariants: {
        size: 'sm',
        color: 'neutral',
        variant: 'pill'
      }
    },
    tooltip: {
      slots: {
        content:
          'h-auto max-w-tooltip items-start rounded-md px-space-md py-space-sm leading-relaxed whitespace-normal shadow-card',
        text: 'min-w-none overflow-visible whitespace-normal break-words text-clip'
      }
    },
    popover: { slots: { content: 'rounded-lg ring ring-muted shadow-popover' } },
    dropdownMenu: { slots: { content: 'rounded-lg ring ring-muted shadow-popover' } },
    empty: {
      defaultVariants: {
        variant: 'soft',
        size: 'sm'
      },
      slots: {
        root: 'rounded-xl p-space-xxl',
        title: 'font-heading text-heading font-semibold',
        description: 'text-sm leading-relaxed text-muted'
      }
    },
    toast: {
      slots: {
        root: 'rounded-lg bg-elevated p-space-lg shadow-popover ring-none gap-space-md',
        title: 'text-sm font-semibold leading-snug break-words text-highlighted',
        description: 'mt-space-xs text-xs leading-relaxed break-words text-muted',
        icon: 'size-icon-md shrink-none',
        actions: 'flex flex-wrap gap-space-sm shrink-none',
        close: 'p-none'
      },
      variants: {
        orientation: {
          vertical: { actions: 'mt-space-md' },
          horizontal: { actions: 'mt-none' }
        }
      }
    },
    badge: {
      slots: { base: 'rounded-sm font-medium' },
      defaultVariants: { variant: 'soft' }
    },
    table: {
      slots: {
        th: 'bg-muted px-space-lg py-space-md text-xs font-medium text-muted',
        td: 'px-space-lg py-space-md text-sm font-normal'
      }
    },
    navigationMenu: {
      slots: {
        link: 'rounded-md font-medium',
        linkLeadingIcon: 'size-icon-md'
      }
    }
  }
})
