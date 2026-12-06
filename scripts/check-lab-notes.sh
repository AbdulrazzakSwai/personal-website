#!/usr/bin/env bash
set -uo pipefail

# Resolve repository root using bash parameter expansion only.
script_path="${BASH_SOURCE[0]}"
if [[ "$script_path" == */* ]]; then
  script_dir="${script_path%/*}"
  cd "$script_dir/.." || exit 2
else
  cd .. || exit 2
fi

shopt -s nullglob
files=(_lab_notes/*.md)
shopt -u nullglob

if (( ${#files[@]} == 0 )); then
  echo "No lab notes found in _lab_notes/*.md. Nothing to check."
  exit 0
fi

trim() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

strip_unquoted_comment_and_quotes() {
  local v
  v="$(trim "$1")"
  if [[ "$v" == \"*\" ]]; then
    v="${v#\"}"
    v="${v%\"}"
    v="$(trim "$v")"
  elif [[ "$v" == \'*\' ]]; then
    v="${v#\'}"
    v="${v%\'}"
    v="$(trim "$v")"
  else
    # Strip trailing YAML comment preceded by whitespace when unquoted.
    if [[ "$v" =~ ^([^#]*[^[:space:]])[[:space:]]+#.*$ ]]; then
      v="$(trim "${BASH_REMATCH[1]}")"
    elif [[ "$v" == \#* ]]; then
      v=""
    fi
  fi
  printf '%s' "$v"
}

violations=0

report_violation() {
  local file="$1"
  local line="$2"
  local msg="$3"
  printf '%s:%s: %s\n' "$file" "$line" "$msg"
  violations=$((violations + 1))
}

run_grep_check() {
  local file="$1"
  local label="$2"
  shift 2
  local output status line_no match_text
  output="$(grep "$@" "$file")"
  status=$?
  if (( status > 1 )); then
    printf 'Error running grep on %s (exit %d)\n' "$file" "$status" >&2
    exit 2
  fi
  if (( status == 0 )); then
    while IFS= read -r entry; do
      [[ -z "$entry" ]] && continue
      line_no="${entry%%:*}"
      match_text="${entry#*:}"
      if [[ -n "$label" ]]; then
        report_violation "$file" "$line_no" "$label ($match_text)"
      else
        report_violation "$file" "$line_no" "$match_text"
      fi
    done <<< "$output"
  fi
}

check_frontmatter() {
  local file="$1"
  local line_no=0
  local in_fm=0
  local fm_closed=0
  local current_key=""
  local expecting_block=""
  local line clean_line key raw_val val

  local -A fm_seen=()
  local -A fm_line=()
  local -A fm_val=()

  while IFS= read -r line || [[ -n "$line" ]]; do
    line_no=$((line_no + 1))
    line="${line%$'\r'}"

    if (( line_no == 1 )); then
      if [[ "$line" != "---" ]]; then
        report_violation "$file" 1 "missing YAML frontmatter (first line must be '---')"
        return
      fi
      in_fm=1
      continue
    fi

    if (( in_fm == 1 )); then
      if [[ "$line" == "---" || "$line" == "..." ]]; then
        fm_closed=1
        break
      fi

      # Continuation lines for block scalars or multi-line YAML lists.
      if [[ -n "$current_key" && ( "$line" =~ ^[[:space:]]+ || "$line" =~ ^-[[:space:]]+ ) ]]; then
        clean_line="$(trim "$line")"
        if [[ -z "$clean_line" || "$clean_line" == \#* ]]; then
          continue
        fi
        if [[ "$expecting_block" == "list" && "$clean_line" =~ ^-[[:space:]]*(.*)$ ]]; then
          val="$(strip_unquoted_comment_and_quotes "${BASH_REMATCH[1]}")"
          if [[ -n "$val" ]]; then
            if [[ -n "${fm_val[$current_key]:-}" ]]; then
              fm_val["$current_key"]="${fm_val[$current_key]}, $val"
            else
              fm_val["$current_key"]="$val"
            fi
          fi
        elif [[ "$expecting_block" == "scalar" ]]; then
          if [[ -n "${fm_val[$current_key]:-}" ]]; then
            fm_val["$current_key"]="${fm_val[$current_key]} $clean_line"
          else
            fm_val["$current_key"]="$clean_line"
          fi
        elif [[ "$clean_line" =~ ^-[[:space:]]*(.*)$ ]]; then
          val="$(strip_unquoted_comment_and_quotes "${BASH_REMATCH[1]}")"
          if [[ -n "$val" ]]; then
            if [[ -n "${fm_val[$current_key]:-}" ]]; then
              fm_val["$current_key"]="${fm_val[$current_key]}, $val"
            else
              fm_val["$current_key"]="$val"
            fi
          fi
        fi
        continue
      fi

      current_key=""
      expecting_block=""

      clean_line="$(trim "$line")"
      [[ -z "$clean_line" || "$clean_line" == \#* ]] && continue

      if [[ "$line" =~ ^([A-Za-z_][A-Za-z0-9_]*):(.*)$ ]]; then
        key="${BASH_REMATCH[1]}"
        raw_val="${BASH_REMATCH[2]}"
        fm_seen["$key"]=1
        fm_line["$key"]="$line_no"
        current_key="$key"

        val="$(trim "$raw_val")"
        if [[ "$val" =~ ^(\||\|-|\|\+|>|>-|>\+)$ ]]; then
          expecting_block="scalar"
          fm_val["$key"]=""
        elif [[ -z "$val" || "$val" == \#* ]]; then
          expecting_block="list"
          fm_val["$key"]=""
        elif [[ "$val" =~ ^\[(.*)\]$ ]]; then
          fm_val["$key"]="$(trim "${BASH_REMATCH[1]}")"
        else
          fm_val["$key"]="$(strip_unquoted_comment_and_quotes "$val")"
        fi
      fi
    fi
  done < "$file"

  if (( fm_closed == 0 )); then
    report_violation "$file" 1 "unclosed YAML frontmatter (missing closing '---')"
    return
  fi

  local req_key
  for req_key in title date summary note_type tags; do
    if [[ -z "${fm_seen[$req_key]:-}" ]]; then
      report_violation "$file" 1 "missing required frontmatter key '$req_key'"
    elif [[ -z "${fm_val[$req_key]:-}" ]]; then
      report_violation "$file" "${fm_line[$req_key]}" "empty required frontmatter key '$req_key'"
    fi
  done

  if [[ -n "${fm_val[note_type]:-}" ]]; then
    case "${fm_val[note_type]}" in
      experiment|failure|tooling|build-log) ;;
      *)
        report_violation "$file" "${fm_line[note_type]}" "invalid note_type '${fm_val[note_type]}' (expected one of: experiment, failure, tooling, build-log)"
        ;;
    esac
  fi
}

for file in "${files[@]}"; do
  run_grep_check "$file" "em dash (U+2014) found" -nP '(*UTF)\x{2014}'
  run_grep_check "$file" "banned phrase" -inPo '(*UTF)\b(excited to share|happy to share|thrilled to announce|excited to announce|delighted to share|it['\''\x{2019}]s not about|it is not about|it['\''\x{2019}]s not just|it is not just)\b'
  run_grep_check "$file" "emoji character found" -nP '(*UTF)[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]'
  check_frontmatter "$file"
done

if (( violations > 0 )); then
  printf 'Found %d violation(s) across %d lab note(s).\n' "$violations" "${#files[@]}"
  exit 1
fi

printf 'Checked %d lab note(s): no violations found.\n' "${#files[@]}"
exit 0
