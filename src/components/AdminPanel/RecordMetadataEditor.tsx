import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button, FormGroup, Input, Label, Pill, Select, Switch } from "manhart-ui";
import { useRecords } from "../../hooks/useRecords";
import { useTagOptions } from "../../hooks/useTagOptions";
import { usePurchaseLocationOptions } from "../../hooks/usePurchaseLocationOptions";
import type { Record } from "../../types/Record";
import styles from "./RecordMetadataEditor.module.css";

const NEW_LOCATION_VALUE = "__new__";

interface RecordMetadataEditorProps {
  record: Record;
}

export function RecordMetadataEditor({ record }: RecordMetadataEditorProps) {
  const { updateRecord } = useRecords();
  const { options: tagOptions, createOption: createTagOption } = useTagOptions();
  const { options: locationOptions, createOption: createLocationOption } =
    usePurchaseLocationOptions();

  const [addingLocation, setAddingLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState("");
  const [newTagName, setNewTagName] = useState("");

  const savedDate = record.acquired_at ? record.acquired_at.slice(0, 10) : "";
  const [dateInput, setDateInput] = useState(savedDate);

  useEffect(() => {
    setDateInput(savedDate);
  }, [record.id, savedDate]);

  const save = (updates: Partial<Record>) => {
    updateRecord({ id: String(record.id), updates });
  };

  const toggleFavorite = () => {
    save({ is_favorite: !record.is_favorite });
  };

  const commitDate = () => {
    if (dateInput !== savedDate) {
      save({ acquired_at: dateInput || null });
    }
  };

  const handleLocationChange = (value: string) => {
    if (value === NEW_LOCATION_VALUE) {
      setAddingLocation(true);
      return;
    }
    save({ purchase_location: value || null });
  };

  const handleAddLocation = async () => {
    const name = newLocationName.trim();
    if (!name) return;
    const existing = locationOptions.find(
      (o) => o.name.toLowerCase() === name.toLowerCase()
    );
    const finalName = existing ? existing.name : (await createLocationOption(name)).name;
    save({ purchase_location: finalName });
    setNewLocationName("");
    setAddingLocation(false);
  };

  const handleAddTag = async () => {
    const name = newTagName.trim();
    if (!name) return;
    const currentTags = record.tags ?? [];
    const existing = tagOptions.find(
      (o) => o.name.toLowerCase() === name.toLowerCase()
    );
    const finalName = existing ? existing.name : (await createTagOption(name)).name;
    if (!currentTags.some((t) => t.toLowerCase() === finalName.toLowerCase())) {
      save({ tags: [...currentTags, finalName] });
    }
    setNewTagName("");
  };

  const handleRemoveTag = (tag: string) => {
    save({ tags: (record.tags ?? []).filter((t) => t !== tag) });
  };

  return (
    <div className={styles.container}>
      <Switch
        label="Favorite"
        checked={!!record.is_favorite}
        onChange={toggleFavorite}
      />

      <FormGroup>
        <Label htmlFor="meta-acquired">Acquired</Label>
        <Input
          id="meta-acquired"
          type="date"
          size="small"
          value={dateInput}
          onChange={(e) => setDateInput(e.target.value)}
          onBlur={commitDate}
        />
      </FormGroup>

      <FormGroup>
        <Label htmlFor="meta-location">Purchase location</Label>
        {addingLocation ? (
          <div className={styles.inlineAdd}>
            <Input
              id="meta-location"
              size="small"
              value={newLocationName}
              onChange={(e) => setNewLocationName(e.target.value)}
              placeholder="New location name"
              autoFocus
            />
            <Button variant="primary" size="small" onClick={handleAddLocation}>
              Add
            </Button>
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                setAddingLocation(false);
                setNewLocationName("");
              }}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Select
            id="meta-location"
            size="small"
            value={record.purchase_location ?? ""}
            onChange={handleLocationChange}
            options={[
              { value: "", label: "— None —" },
              ...locationOptions.map((o) => ({ value: o.name, label: o.name })),
              { value: NEW_LOCATION_VALUE, label: "+ Add new location..." },
            ]}
          />
        )}
      </FormGroup>

      <FormGroup>
        <Label htmlFor="meta-tag">Tags</Label>
        {(record.tags ?? []).length > 0 && (
          <div className={styles.chips}>
            {(record.tags ?? []).map((tag) => (
              <Pill
                key={tag}
                as="button"
                size="small"
                onClick={() => handleRemoveTag(tag)}
                aria-label={`Remove tag ${tag}`}
                title={`Remove ${tag}`}
              >
                {tag} <X size={12} aria-hidden />
              </Pill>
            ))}
          </div>
        )}
        <div className={styles.inlineAdd}>
          <Input
            id="meta-tag"
            size="small"
            list="tag-options-list"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddTag();
              }
            }}
            placeholder="Add a tag..."
          />
          <datalist id="tag-options-list">
            {tagOptions.map((o) => (
              <option key={o.id} value={o.name} />
            ))}
          </datalist>
          <Button variant="secondary" size="small" onClick={handleAddTag}>
            Add
          </Button>
        </div>
      </FormGroup>
    </div>
  );
}
