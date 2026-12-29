import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { MySQL, sql } from '@codemirror/lang-sql';
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';

const MUSEUM_SCHEMA: Record<string, readonly string[]> = {
  empleados: ['id', 'nombre', 'puesto', 'salario', 'estatura_cm'],
  salas: ['id', 'nombre', 'piso'],
  accesos: ['id', 'empleado_id', 'sala_id', 'fecha_hora'],
  llamadas: ['id', 'origen_id', 'destino_id', 'fecha_hora', 'duracion_seg'],
  depositos: ['id', 'empleado_id', 'fecha', 'monto', 'concepto'],
};

export class SqlEditorPanel {
  private view: EditorView;

  constructor(container: HTMLElement, onRun: () => void, initialValue = '') {
    const runKeymap = Prec.highest(
      keymap.of([
        {
          key: 'Enter',
          run: () => {
            onRun();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          run: () => {
            onRun();
            return true;
          },
        },
        {
          key: 'Shift-Enter',
          run: (view) => {
            view.dispatch(view.state.replaceSelection('\n'));
            return true;
          },
        },
      ]),
    );

    const state = EditorState.create({
      doc: initialValue,
      extensions: [
        lineNumbers(),
        history(),
        bracketMatching(),
        sql({ dialect: MySQL, schema: MUSEUM_SCHEMA, upperCaseKeywords: true }),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        oneDark,
        runKeymap,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        placeholder('Escribe tu consulta MySQL aquí... (Enter para ejecutar, Shift+Enter nueva línea)'),
        EditorView.theme(
          {
            '&': {
              fontSize: '13.5px',
              minHeight: '86px',
              maxHeight: '180px',
              borderRadius: '2px',
              border: '1px solid #8a662b',
              backgroundColor: '#060c09',
              color: '#b8f5c8',
              boxShadow: 'inset 0 0 14px rgba(246, 196, 83, 0.08)',
            },
            '.cm-scroller': {
              overflow: 'auto',
              fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', ui-monospace, monospace",
            },
            '.cm-gutters': {
              backgroundColor: '#0c1510',
              color: '#a37b3b',
              borderRight: '1px solid #3f3420',
            },
            '.cm-activeLine': {
              backgroundColor: 'rgba(246, 196, 83, 0.07)',
            },
            '.cm-activeLineGutter': {
              backgroundColor: 'rgba(246, 196, 83, 0.14)',
              color: '#f6c453',
            },
            '.cm-cursor': {
              borderLeftColor: '#f6c453',
              borderLeftWidth: '2px',
            },
            '.cm-content': {
              padding: '8px 6px',
              caretColor: '#f6c453',
            },
            '&.cm-focused': {
              outline: '1px solid #f6c453',
            },
          },
          { dark: true },
        ),
      ],
    });

    this.view = new EditorView({ state, parent: container });
  }

  public getValue(): string {
    return this.view.state.doc.toString();
  }

  public setValue(text: string): void {
    this.view.dispatch({
      changes: { from: 0, to: this.view.state.doc.length, insert: text },
    });
  }

  public focus(): void {
    this.view.focus();
  }

  public destroy(): void {
    this.view.destroy();
  }
}
