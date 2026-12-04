#include <stdio.h>
#include <stddef.h>
static int last(size_t rows,int a[][3],int *out){
    if(!rows)return 0;
    *out=a[rows-1][2];
    return 1;
}
int main(void){
    int a[2][3]={{1,2,3},{4,5,6}};
    int (*row)[3]=a;
    int *items[3]={&a[0][0],&a[1][0],&a[1][2]};
    int result=-1;
    int ok=last(2,row,&result);
    printf("row=%d indirect=%d result=%d ok=%d\n",row[1][2],*items[1],result,ok);
    printf("row stride equals row size=%d\n",
           sizeof *row==sizeof a[0] && (row+1)==&a[1]);
    ok=last(0,row,&result);
    printf("empty=%d retained=%d\n",ok,result);
    return 0;
}
