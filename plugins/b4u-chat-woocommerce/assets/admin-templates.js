document.querySelectorAll('[data-template-editor]').forEach((editor) => {
	const body = editor.querySelector('[name="template_body"]');
	const samples = editor.querySelector('[name="template_samples"]');
	const preview = editor.querySelector('[data-template-preview]');
	const empty = preview.textContent;

	function updatePreview() {
		const values = samples.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
		preview.textContent = body.value.trim().replace(/\{\{(\d+)\}\}/g, (match, index) => values[Number(index) - 1] ?? match) || empty;
	}

	body.addEventListener('input', updatePreview);
	samples.addEventListener('input', updatePreview);
	updatePreview();
});
