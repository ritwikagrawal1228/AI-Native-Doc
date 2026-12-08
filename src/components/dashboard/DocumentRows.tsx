import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { Heading, Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { FileText, Trash2 } from "lucide-react";
import type { DocSummary } from "@/lib/types";
import styles from "./dashboard.module.css";

const roles = { owner: "Owner", editor: "Can edit", commenter: "Can comment", viewer: "View only" };

function editedAt(timestamp: number, now: number) {
  const seconds = Math.max(0, now - timestamp) / 1000;
  if (seconds < 45) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  if (seconds < 604800) return `${Math.round(seconds / 86400)} d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function DocumentRows({ group, documents, query, counts, now, disabled, onDelete }: {
  group: "owned" | "shared";
  documents: DocSummary[];
  query: string;
  counts: Record<string, number | null | undefined>;
  now: number;
  disabled: boolean;
  onDelete: (document: DocSummary) => void;
}) {
  const owned = group === "owned";
  const heading = owned ? "Owned by me" : "Shared with me";
  const search = query.trim().toLowerCase();
  const rows = documents.filter((doc) => doc.title.toLowerCase().includes(search));
  return (
    <VStack as="section" gap={2}>
      <HStack gap={2} vAlign="center">
        <Heading level={2} className={styles.sectionTitle}>{heading}</Heading>
        <Text type="supporting" color="secondary">{rows.length}</Text>
      </HStack>
      <VStack className={styles.list}>
        {rows.length ? (
          <Table aria-label={heading} hasHover dividers="rows">
            <TableHeader>
              <TableRow>
                <TableHeaderCell scope="col">Title</TableHeaderCell>
                <TableHeaderCell scope="col">Owner</TableHeaderCell>
                <TableHeaderCell scope="col">Access</TableHeaderCell>
                <TableHeaderCell scope="col">Last edited</TableHeaderCell>
                <TableHeaderCell scope="col" aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((doc) => {
                const count = counts[doc.id];
                let access = roles[doc.role];
                if (owned) {
                  if (count === null) access = "Access unavailable";
                  else if (count === undefined) access = "Loading…";
                  else access = count === 0 ? "Private" : `Shared with ${count}`;
                }
                return (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <HStack gap={4} vAlign="center" className={styles.titleCell}>
                        <FileText size={16} aria-hidden="true" />
                        <Link href={`/docs/${encodeURIComponent(doc.id)}`} color="primary" weight="semibold">
                          {doc.title}
                        </Link>
                      </HStack>
                    </TableCell>
                    <TableCell>
                      <HStack gap={1.5} vAlign="center" className={styles.owner} data-self={owned}>
                        <Avatar name={doc.ownerName} size={24} />
                        <Text color="secondary" type="supporting">{owned ? "You" : doc.ownerName}</Text>
                      </HStack>
                    </TableCell>
                    <TableCell>
                      <strong className={styles.access} data-role={doc.role}>{access}</strong>
                    </TableCell>
                    <TableCell><time dateTime={new Date(doc.updatedAt).toISOString()}
                      title={new Date(doc.updatedAt).toLocaleString()}>{editedAt(doc.updatedAt, now)}</time></TableCell>
                    <TableCell>
                      {owned && <Button label={`Delete ${doc.title}`} isIconOnly variant="ghost" size="sm"
                        icon={<Trash2 size={16} aria-hidden="true" />} isDisabled={disabled} onClick={() => onDelete(doc)} />}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <VStack padding={5} gap={1}>
            <Text weight="semibold">{search ? "No matches" : owned ? "No documents yet" : "Nothing shared with you"}</Text>
            <Text color="secondary">{search
              ? `${owned ? "Nothing you own matches" : "No shared documents match"} “${query.trim()}”.`
              : owned ? "Create a new document or upload a file to get started."
                : "When someone shares a document with you, it shows up here."}</Text>
          </VStack>
        )}
      </VStack>
    </VStack>
  );
}
