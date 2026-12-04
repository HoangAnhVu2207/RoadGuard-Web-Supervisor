import styles from './RoadPhoto.module.scss';

type Props = {
  image: string;
  compactImage?: string;
  alt: string;
  width: number;
  height: number;
  priority?: boolean;
};

export function RoadPhoto({image, compactImage, alt, width, height, priority = false}: Props) {
  return <picture className={styles.photo}>
    {compactImage && <source media="(max-width: 680px)" srcSet={compactImage}/>}
    <img src={image} alt={alt} width={width} height={height}
      loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async"/>
  </picture>;
}
