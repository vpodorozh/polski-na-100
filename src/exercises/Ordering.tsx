import {
  DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Ordering } from "../content/schema";
import type { OrderingAnswer } from "../engine/grade";
import { renderInline, plain } from "../ui/RichText";
import { t } from "../i18n/pl";
import { mark, type ExProps } from "./types";

function Row({ id, index, total, text, onMove, locked, ok }: {
  id: string; index: number; total: number; text: string; onMove: (from: number, to: number) => void; locked: boolean; ok?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: locked });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <li ref={setNodeRef} style={style} className={`order__item${isDragging ? " is-dragging" : ""}${mark(ok)}`}>
      <span className="order__handle" {...attributes} {...listeners} aria-label={`${index + 1}. ${plain(text)} – przeciągnij`} aria-roledescription="element do przeciągnięcia">
        <span aria-hidden="true">⋮⋮</span>
      </span>
      <span className="order__num" aria-hidden="true">{index + 1}.</span>
      <span className="order__text">{renderInline(text)}</span>
      {!locked && (
        <span className="order__btns">
          <button type="button" className="icon-btn" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`${t.ex.up}: ${plain(text)}`}>↑</button>
          <button type="button" className="icon-btn" disabled={index === total - 1} onClick={() => onMove(index, index + 1)} aria-label={`${t.ex.down}: ${plain(text)}`}>↓</button>
        </span>
      )}
    </li>
  );
}

export function OrderingEx({ ex, value, onChange, result }: ExProps<Ordering, OrderingAnswer>) {
  const order = value ?? ex.items.map((i) => i.id);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const move = (from: number, to: number) => onChange(arrayMove(order, from, to));
  const onEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    move(order.indexOf(String(e.active.id)), order.indexOf(String(e.over.id)));
  };
  const byId = Object.fromEntries(ex.items.map((i) => [i.id, i.text]));
  return (
    <div className="order">
      {!result && <p className="help">{t.ex.dragHint}</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="order__list">
            {order.map((id, i) => (
              <Row key={id} id={id} index={i} total={order.length} text={byId[id] ?? id} onMove={move} locked={!!result}
                ok={result ? ex.answer[i] === id : undefined} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}
