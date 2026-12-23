export interface TextReadableFile {
  text(): Promise<string>;
}

export async function readDocumentFile(file: TextReadableFile): Promise<string> {
  return file.text();
}
