import { useEffect, useId, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { MAX_IMAGE_MB, imageProblem } from '../../utils/images'
import { buttonClasses } from '../../utils/ui'

// A temporary blob: URL for a chosen File, revoked when it changes or unmounts.
function useObjectUrl(file) {
    const [url, setUrl] = useState(null)
    useEffect(() => {
        if (!file) return setUrl(null)
        const next = URL.createObjectURL(file)
        setUrl(next)
        return () => URL.revokeObjectURL(next)
    }, [file])
    return url
}

// Pick / replace / remove one image. Nothing is uploaded here: the parent form sends the file
// on Save and reports { file, remove } through onChange. resetKey clears the pending choice.
export default function ImagePicker({ label, currentUrl, onChange, fallback, resetKey }) {
    const inputId = useId()
    const inputRef = useRef(null)
    const [file, setFile] = useState(null)
    const [removed, setRemoved] = useState(false)
    const [error, setError] = useState('')
    const preview = useObjectUrl(file)

    useEffect(() => {
        setFile(null)
        setRemoved(false)
        setError('')
    }, [resetKey])

    const shown = preview ?? (removed ? null : currentUrl)

    const pick = (e) => {
        const chosen = e.target.files?.[0]
        e.target.value = '' // allow choosing the same file again
        if (!chosen) return
        const problem = imageProblem(chosen)
        setError(problem)
        if (problem) return
        setFile(chosen)
        setRemoved(false)
        onChange({ file: chosen, remove: false })
    }

    const remove = () => {
        setFile(null)
        setRemoved(true)
        setError('')
        onChange({ file: null, remove: true })
    }

    return (
        <div>
            {label && <p className="mb-1 text-sm font-medium text-gray-900">{label}</p>}
            <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100 text-gray-400">
                    {shown ? (
                        <img src={shown} alt={label ? `${label} preview` : 'Preview'} className="h-full w-full object-cover" />
                    ) : (
                        fallback
                    )}
                </div>
                <div className="space-y-2">
                    <input
                        id={inputId}
                        ref={inputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={pick}
                    />
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={buttonClasses('outline', 'sm')} onClick={() => inputRef.current?.click()}>
                            <ImagePlus className="h-4 w-4" aria-hidden="true" /> {shown ? 'Change photo' : 'Choose photo'}
                        </button>
                        {shown && (
                            <button type="button" className={buttonClasses('ghost', 'sm')} onClick={remove}>
                                <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
                            </button>
                        )}
                    </div>
                    <p className="text-xs text-gray-600">JPEG, PNG or WebP, up to {MAX_IMAGE_MB} MB.</p>
                    {error && (
                        <p role="alert" className="text-xs font-medium text-red-600">
                            {error}
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
