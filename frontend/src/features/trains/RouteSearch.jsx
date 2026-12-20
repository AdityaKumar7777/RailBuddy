import { useId, useState } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { Field } from '../../components/shared'

export default function RouteSearch({ label, icon, placeholder, options, value, onSelect, onSearch, emptyText = "No matching stations." }) {
  const id = useId()
  // Keep partial searches separate from the confirmed journey.
  const [query, setQuery] = useState(null)
  const [active, setActive] = useState(0)
  const open = query !== null
  const selected = options.find((option) => option.value === value)
  const term = query?.trim().toLowerCase() || ''
  const results = onSearch && term ? options : options.filter((option) => option.label.toLowerCase().includes(term))

  function search(text) {
    onSearch?.(text || "")
    setQuery(text)
    setActive(0)
  }

  function choose(option) {
    if (option && option.value !== value) onSelect(option.value)
    search(null)
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return
    const { key } = event
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      const step = key === 'ArrowDown' ? 1 : -1
      if (!open) search('')
      if (results.length) {
        const start = open ? active : step === 1 ? -1 : 0
        const next = (start + step + results.length) % results.length
        setActive(next)
        document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' })
      }
    } else if (open && key === 'Enter') {
      event.preventDefault()
      if (results[active]) choose(results[active])
    } else if (open && key === 'Escape') {
      event.preventDefault()
      search(null)
    }
  }

  return (
    <div className="route-search">
      <Field label={label} icon={icon}>
        <input
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={open && results[active] ? id + '-' + active : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query ?? selected?.label ?? ''}
          onFocus={() => search('')}
          onClick={() => !open && search('')}
          onChange={(event) => search(event.target.value)}
          onBlur={() => choose(term && results.length === 1 ? results[0] : null)}
          onKeyDown={handleKey}
        />
        <ChevronDown size={17} className="down-icon" />
      </Field>
      {open && (
        <div className="route-menu">
          <ul role="listbox" id={id} aria-label={label}>
            {results.map((option, index) => (
              <li
                key={option.value}
                id={id + '-' + index}
                role="option"
                aria-selected={value === option.value}
                className={active === index ? 'highlight' : ''}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(option)}
              >
                {option.label}
                {value === option.value && <Check size={16} />}
              </li>
            ))}
          </ul>
          {!results.length && <p role="status">{emptyText}</p>}
        </div>
      )}
    </div>
  )
}
