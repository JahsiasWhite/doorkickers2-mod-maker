import SingleFileUpload from './SingleFileUpload';

const FileUpload = ({ equipmentForm, setEquipmentForm }) => {
  // Functional update so a pick never overwrites a newer edit
  const handleFileUpload = (file, fileVar) =>
    setEquipmentForm((prev) => ({ ...prev, [fileVar]: file }));

  const current = [equipmentForm.ddsFile, equipmentForm.ddsFileSmall]
    .filter(Boolean)
    .map((f) => f.name)
    .join(', ');

  return (
    <div className="text-gray-300">
      <label className="block text-sm font-medium mb-1">Image Icon</label>
      <div className="border rounded p-2">
        <SingleFileUpload
          onFileUpload={(file, filePath) => handleFileUpload(file, 'ddsFile')}
          accept=".dds"
        />

        <SingleFileUpload
          onFileUpload={(file, filePath) =>
            handleFileUpload(file, 'ddsFileSmall')
          }
          accept=".dds"
        />
        <p className="ml-2 mt-2 text-sm text-gray-400">
          First the icon, then its small version. The small one is saved as
          &lt;icon name&gt;_small.dds automatically.
        </p>
        {current && (
          <p className="ml-2 mt-1 text-sm text-green-400">Current: {current}</p>
        )}
      </div>
    </div>
  );
};

export default FileUpload;
