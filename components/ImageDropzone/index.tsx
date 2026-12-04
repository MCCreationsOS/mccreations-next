'use client'

import { FilePreview } from '@/app/api/types'
import Image from 'next/image'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FileRejection, useDropzone } from 'react-dropzone'
import { ImagePlus, ImageUp, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useTokenOrKey } from '@/app/api/hooks/users'
import { toast } from 'sonner'
import { DragDropContext, Draggable, Droppable, DropResult, ResponderProvided } from '@hello-pangea/dnd'
import { cn } from '@/lib/utils'
import { Uploader } from '@/app/api/upload'
import { shimmer, toBase64 } from '../skeletons/imageShimmer'

/**
 * The representation of an uploaded image
 * @param name The name of the image
 * @param url The url of the image
 */
export interface UploadedImageRepresentation {
    name: string,
    url?: string,
    progress: number,
    uploaded: boolean
}

/**
 * A dropzone for images, uses react-dropzone
 * @param presetImage The preset image to display
 * @param onImagesUploaded The function to call when images are uploaded
 * @param allowMultiple Whether or not the dropzone should allow multiple images to be uploaded
 * @param presetFiles The preset files to display
 */
/** Matches the API's per-file upload limit */
const MAX_IMAGE_SIZE_MB = 30

function initialFiles(presetFiles?: string, presetImage?: string): UploadedImageRepresentation[] {
    if(presetImage) return [{url: presetImage, name: presetImage, progress: 100, uploaded: true}]
    if(presetFiles) {
        try {
            const files = JSON.parse(presetFiles) as UploadedImageRepresentation[] | null
            if(files && files.length > 0) return files.map(file => ({...file, progress: file.progress ?? 100, uploaded: file.uploaded ?? true}))
        } catch {}
    }
    return []
}

const ImageDropzone = ({ forWhat, presetImage, onImagesUploaded, allowMultiple, presetFiles }: { forWhat: string, presetImage?: string, onImagesUploaded(files: UploadedImageRepresentation[]) : void, allowMultiple: boolean, presetFiles?: string }) => {
    const [files, setFiles] = useState<UploadedImageRepresentation[]>(() => initialFiles(presetFiles, presetImage))
    const isFirstRender = useRef(true)
    const [rejected, setRejected] = useState<FileRejection[]>([])
    const [progress, setProgress] = useState<number>(100)
    const {token} = useTokenOrKey();
    const t = useTranslations()

    const uploading = files.filter(file => !file.uploaded)
    const currentUploadingIndex = uploading.length > 0 ? Math.floor(progress / (100 / uploading.length)) : 0
    const filesWithProgress = files.map((file) => {
        if (file.uploaded || progress === 100 || uploading.length === 0) return file
        const idx = uploading.indexOf(file)
        if (idx < currentUploadingIndex) return { ...file, progress: 100 }
        if (idx === currentUploadingIndex) return { ...file, progress: (progress * uploading.length) % 100 }
        return file
    })

    const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
        if (acceptedFiles?.length) {

            const uploader = new Uploader(acceptedFiles, token, forWhat)
            setFiles(previousFiles => [...previousFiles, ...acceptedFiles.map(file => ({name: file.name, progress: 0, uploaded: false}))])
            uploader.onProgress = (progress: number) => {
                setProgress(progress)
            }
            uploader.onComplete = (uploadedFiles: {type: string, name: string, location: string}[]) => {
                if(allowMultiple) {
                    setFiles(previousFiles => [
                        ...previousFiles.filter(file => file.uploaded === true),
                        ...uploadedFiles.map(file => ({name: file.name, url: file.location, progress: 100, uploaded: true}))
                    ])
                } else {
                    setFiles([{name: uploadedFiles[0].name, url: uploadedFiles[0].location, progress: 100, uploaded: true}])
                }
            }
            uploader.onError = (error: Error) => {
                toast.error(error.message)
                // Drop the placeholders for this batch so they don't sit at 0% forever
                setFiles(previousFiles => previousFiles.filter(file => file.uploaded === true))
                setProgress(100)
            }
            uploader.upload().catch(() => { /* reported through onError */ })
        }

        if (rejectedFiles?.length) {
            setRejected(previousFiles => [...previousFiles, ...rejectedFiles])
            rejectedFiles.forEach(file => {
                let message = file.file.name + " - "
                file.errors.forEach(error => {
                    switch (error.code) {
                        case 'file-invalid-type':
                            message += t('Components.Dropzone.invalid_type', { type: t('Components.Dropzone.FileTypes.image') });
                            break;
                        case 'file-too-large':
                            message += t('Components.Dropzone.file_too_large', { max_size: `${MAX_IMAGE_SIZE_MB}MB` });
                            break;
                        default:
                            message += t('Components.Dropzone.file_unknown');
                            break;
                    }
                })
                toast.error(message)
            })
        }
    }, [token, forWhat, allowMultiple, t])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        accept: {
            'image/*': []
        },
        maxSize: MAX_IMAGE_SIZE_MB * 1024 * 1024,
        maxFiles: (allowMultiple) ? 10 : 1,
        onDrop
    })

    useEffect(() => {
        // Only report real changes, not the presets we started with
        if(isFirstRender.current) {
            isFirstRender.current = false
            return
        }
        onImagesUploaded(files.map(file => ({url: file.url, name: file.name, progress: file.progress, uploaded: file.uploaded})));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [files])

    const removeFile = (name: string) => {
        setFiles(files => files.filter(file => file.name !== name))
    }

    const removeAll = () => {
        setFiles([])
        setRejected([])
    }

    const removeRejected = (name: string) => {
        setRejected(files => files.filter(({ file }) => file.name !== name))
    }

    const onDragEnd = useCallback((result: DropResult, provided: ResponderProvided) => {
        if(result.destination?.index !== undefined) {
            moveFile(result.source.index, result.destination.index)
        }
      }, []);

      const moveFile = (from: number, to: number) => {
          setFiles(prevFiles => {
              const newFiles = [...prevFiles]
              newFiles.splice(to, 0, newFiles.splice(from, 1)[0])
              return newFiles
            })
    }

    const singleImage = !allowMultiple ? files[0] : undefined
    const singleUploading = !allowMultiple && progress !== 100

    // Single image (banners, icons): the slot shows the current image and is clicked to replace it
    if (!allowMultiple) {
        return (
            <div {...getRootProps()} className={cn('group relative w-full max-w-md aspect-video cursor-pointer overflow-hidden',
                !singleImage?.url && EMPTY_SLOT, isDragActive && DRAG_ACTIVE)}>
                <input {...getInputProps({ name: 'file' })} />
                {singleImage?.url && <Image className="absolute inset-0 w-full h-full object-cover" src={singleImage.url} width={1280} height={720} alt='' />}
                <div className={cn('absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center transition-opacity',
                    singleImage?.url ? 'bg-black/60 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100' : '', isDragActive && 'opacity-100')}>
                    <ImageUp className="w-6 h-6" />
                    <span className="font-bold text-sm">
                        {isDragActive ? t('Components.Dropzone.hovering') : singleImage?.url ? t('Components.Dropzone.replace') : t('Components.Dropzone.add_image')}
                    </span>
                    {!singleImage?.url && <span className="text-xs text-muted-foreground">{t('Components.Dropzone.hint', { max_size: `${MAX_IMAGE_SIZE_MB}MB` })}</span>}
                </div>
                {singleUploading && <UploadBar value={progress} />}
            </div>
        )
    }

    // Gallery: an "add" slot, then the images in order. The first one is the creation's cover.
    return (
        <div className="flex flex-col gap-2 w-full min-w-0">
            <div className="flex flex-row gap-2 w-full min-w-0">
                <div {...getRootProps()} className={cn(TILE, EMPTY_SLOT, 'shrink-0 cursor-pointer flex flex-col items-center justify-center gap-1 p-3 text-center hover:text-white text-muted-foreground transition-colors',
                    isDragActive && DRAG_ACTIVE)}>
                    <input {...getInputProps({ name: 'file' })} />
                    <ImagePlus className="w-6 h-6" />
                    <span className="font-bold text-sm text-white">{isDragActive ? t('Components.Dropzone.hovering') : t('Components.Dropzone.add_images')}</span>
                    <span className="text-[11px] leading-tight">{t('Components.Dropzone.hint', { max_size: `${MAX_IMAGE_SIZE_MB}MB` })}</span>
                </div>
                <DragDropContext onDragEnd={onDragEnd}>
                    <Droppable droppableId="droppable" direction="horizontal">
                        {(provided) => (
                            <div ref={provided.innerRef} className="flex flex-row gap-2 overflow-x-auto flex-nowrap min-w-0 pb-1" {...provided.droppableProps}>
                                {filesWithProgress.map((file, idx) => (
                                    <Draggable key={`image-${file.url ?? file.name}-${idx}`} draggableId={`image-${file.url ?? file.name}-${idx}`} index={idx}>
                                        {(provided, snapshot) => (
                                            <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}
                                                className={cn(snapshot.isDragging && 'shadow-[0_8px_0_0_rgba(0,0,0,0.5)]')}>
                                                <GalleryImage
                                                    url={file.url ? file.url : `data:image/svg+xml;base64,${toBase64(shimmer(1280, 720))}`}
                                                    name={file.name}
                                                    removeFile={removeFile}
                                                    cover={idx === 0}
                                                    progress={file.progress}
                                                    dragging={snapshot.isDragging}
                                                />
                                            </div>
                                        )}
                                    </Draggable>
                                ))}
                                {provided.placeholder}
                            </div>
                        )}
                    </Droppable>
                    <input type='hidden' name='files' value={JSON.stringify(filesWithProgress)} />
                </DragDropContext>
            </div>
        </div>
    )
}

/** Gallery tiles are 16:9, the shape images are shown in on creation pages */
const TILE = 'w-48 aspect-video'
/** Empty slots you can drop into: a light dashed outline so they read as "put something here" */
const EMPTY_SLOT = 'border-2 border-dashed border-white/25 hover:border-white/50'
const DRAG_ACTIVE = 'border-2 border-primary border-solid bg-primary/15 text-white'

/** Blocky progress bar along the bottom of a slot */
function UploadBar({ value }: { value: number }) {
    return (
        <div className="absolute inset-x-0 bottom-0 h-2 bg-black/70 border-t-2 border-gray-950" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${value}%` }} />
        </div>
    )
}

export function GalleryImage({url, name, removeFile, cover, progress = 100, dragging}: {url: string, name: string, removeFile: (name: string) => void, cover?: boolean, progress?: number, dragging?: boolean}) {
    const t = useTranslations()
    const uploading = progress !== 100

    return (
        <div className={cn(TILE, 'group relative overflow-hidden cursor-grab active:cursor-grabbing', (cover || dragging) && 'border-primary border-2')}>
            <Image className={cn("w-full h-full object-cover", uploading && 'opacity-40')} src={url} width={384} height={216} alt={`${url.substring(url.lastIndexOf('/') + 1)}`} />
            {cover && <span className="absolute top-1.5 left-1.5 bg-primary text-white px-1.5 py-px text-[10px] font-extrabold uppercase tracking-wider">{t('Components.Dropzone.cover')}</span>}
            {!uploading && (
                <button type="button"
                    className="absolute top-1.5 right-1.5 grid place-items-center w-7 h-7 bg-black/70 border-2 border-gray-950 hover:bg-red-600 cursor-pointer flex md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                    aria-label={t('Components.Dropzone.remove', {name: name.substring(name.lastIndexOf('/') + 1)})}
                    onClick={() => removeFile(name)}>
                    <X className='w-4 h-4'/>
                </button>
            )}
            {uploading && <UploadBar value={progress} />}
        </div>
    )
}

export default ImageDropzone
